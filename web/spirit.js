/* Endzeit – Spielmodus „Spirituelles Erwachen“ (Oberfläche).
   Alle Regeln, Zeiten und Belohnungen entscheidet der Server (api_sp_*). Diese Datei zeigt nur an.
   Nutzt aus app.js: $, esc, api, toast, show, SFX, P, NET, renderStart, wait. */
window.SP=(()=>{
const{$,esc,api,toast,show,renderStart}=window.APP;
let prof=null,code='',R=null,off=0,poll=null,un=null,base=null,tab='gad',key='',draft='',busy=false,prevMus=null;
const sh=()=>prof&&prof.shop||{gad:{},mus:{},fx:{}};
const L=k=>+((prof&&prof.lvl)||{})[k]||0;
// Nur umschalten, wenn der Bildschirm noch nicht sichtbar ist. (Vorher: bei jeder Aktualisierung alle 2 s
// neu „betreten“ → Sprung nach oben + Einblend-Animation = Wackeln.)
const go=id=>{if($(id).classList.contains('hide'))show(id)};
const fmt=n=>Number(n||0).toLocaleString('de-DE');
const DESC={ring:'Ein weiterer Ring um den Kern. Dreht sich gegenläufig.',insel:'Neue schwebende Inseln tauchen auf.',waechter:'Maschinenelfen bewachen den Kern.',knoten:'Glasfaser-Knoten und mehr leuchtende Wurzeln.',kugel:'Das Endziel: die Kugel des Erwachens über dem Kern.',portal:'Ein wirbelndes Sternentor öffnet sich am Himmel.',kosmos:'Luxus: Eine Galaxie dreht sich um deine Basis, alles atmet in Regenbogenfarben.',sp_kristall:'Klare Klangschalen, lange Nachhall.',sp_kosmos:'Tiefer Puls aus dem All mit funkelnden Sternen.',sp_om:'Luxus: Ein endloser, warmer Om-Ton mit Obertönen.',sterne:'Sternschnuppen ziehen über den Himmel.',kaleido:'Der ganze Himmel wird zum Kaleidoskop.',regenbogen:'Regenbogenringe atmen um den Kern.',
 sp_medi:'Ruhige Flächen, langsamer Atem.',sp_drone:'Tiefer Drone mit funkelnden Tönen.',sp_erw:'Eine sanfte, aufsteigende Melodie.',sp_elfen:'Vielstimmiger, schwebender Chor.',
 aura:'Alle 5 Sekunden eine türkise Welle aus dem Kern.',mandala:'Kleine Mandalas schweben herab.',sporen:'Viele bunte Lichtsporen steigen auf.',puls:'Der Himmel wechselt langsam die Farbe.',herz:'Der Kern schlägt wie ein Herz.'};
const LUX=new Set(['kosmos','sp_om']);
// 1.3: gemalte Bilder im Shop. Gadgets zeigen ihr Bild, Musik und Effekte einen Ausschnitt des Hintergrunds.
const ART={ring:'erw_ring',insel:'erw_insel',waechter:'erw_waechter',knoten:'erw_knoten',kugel:'erw_kugel',portal:'erw_portal',kosmos:'erw_kugel'};
function art(sec,id,k){if(sec==='gad'&&ART[id])return`<div class="spart${id==='kosmos'?' kos':''}"><img src="img/${ART[id]}.webp" alt="" loading="lazy"></div>`;
 return`<div class="spart bg" style="background-position:${(k*37)%100}% ${(k*61)%100}%"><span>${sec==='mus'?'♫':'✹'}</span></div>`}
function baseState(){return{lvl:{...(prof.lvl||{})},fx:{...((prof.eq||{}).fx||{})},focus:null}}
/* ---------- Vorschau im Shop: 12 s lang zeigen bzw. anhören, ohne zu kaufen ---------- */
let pvT=null,pvEnd=0;
function preview(sec,id){stopPreview(true);const st=baseState();let name='';
 if(sec==='gad'){const g=sh().gad[id];st.lvl[id]=Math.min(g.p.length,L(id)+1);st.focus=id;if(id==='kosmos'){st.lvl.kugel=1;st.lvl.portal=Math.max(1,L('portal'))}name=g.n+' (Stufe '+st.lvl[id]+')'}
 else if(sec==='fx'){st.fx[id]=true;name=sh().fx[id].n}else{music(id);name=sh().mus[id].n}
 base.set(st);if(sec!=='mus')base.enlighten();$('spStage').scrollIntoView({behavior:'smooth',block:'nearest'});
 $('spTry').classList.remove('hide');$('spTryN').textContent=name;$('spTryBuy').dataset.id=id;$('spTryBuy').dataset.sec=sec;
 const price=sec==='gad'?sh().gad[id].p[L(id)]:sh()[sec][id].p,owned=sec==='gad'?L(id)>=sh().gad[id].p.length:(prof.own||[]).includes(id);
 $('spTryBuy').classList.toggle('hide',owned||price==null);$('spTryBuy').textContent='Kaufen · '+fmt(price)+' ✦';$('spTryBuy').disabled=prof.licht<price;
 pvEnd=Date.now()+12000;pvT=setInterval(()=>{const s=Math.ceil((pvEnd-Date.now())/1000);$('spTryL').textContent=s+' s';if(s<=0)stopPreview()},250)}
function stopPreview(silent){if(!pvT)return;clearInterval(pvT);pvT=null;$('spTry').classList.add('hide');if(base&&prof)base.set(baseState());if(prof)music(prof.eq.mus)}
/* ---------- Erleuchtung für dich: Vollbild-Licht, wenn du einen Punkt holst, gewinnst oder etwas erwachen lässt ---------- */
function myLight(text,big){const o=$('erlOv');o.querySelector('b').textContent=text;o.classList.remove('hide','go','big');void o.offsetWidth;o.classList.add('go');if(big)o.classList.add('big');
 try{SFX.coin();setTimeout(()=>SFX.coin(),350)}catch(e){}clearTimeout(o.__t);o.__t=setTimeout(()=>o.classList.add('hide'),big?3600:2600)}
function setLicht(){$('spLicht').innerHTML=`${fmt(prof.licht)} ✦ <small>Relikte</small>`}
function music(id){try{SFX.music(id||'')}catch(e){}}

/* ---------- Basis und Shops ---------- */
async function home(){const s=await api('api_sp_me');if(!s)return;prof=s;stopRoom();show('sSpirit');setLicht();
 if(prevMus===null)prevMus=(APP.P.eq&&APP.P.eq.music)||'';music(prof.eq.mus);
 if(!base)base=SPBASE.mount($('spCv'));base.set(baseState());renderShop();
 $('spResume').innerHTML=s.active?`<button class="btn" style="width:100%;margin-top:8px" id="spRes">Zurück in Raum ${esc(s.active)}</button>`:'';
 if(s.active)$('spRes').onclick=()=>join(s.active)}
function renderShop(){const S=sh();document.querySelectorAll('#spTabs .btn,.spnode').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));let h='';
 if(tab==='gad')h=Object.entries(S.gad).map(([id,g])=>{const lv=L(id),max=g.p.length,nx=g.p[lv],need=Object.entries(g.need||{}).filter(([k,v])=>L(k)<v);
  return`<div class="spi ${LUX.has(id)?'lux':''}">${LUX.has(id)?'<span class="luxb">LUXUS</span>':''}${art('gad',id)}<b>${esc(g.n)} <span class="sm" style="color:#cbbcff">Stufe ${lv}/${max}</span></b><p>${DESC[id]||''}</p>${need.length?`<p style="color:#ff9ad8">Braucht: ${need.map(([k,v])=>esc(S.gad[k].n)+' '+v).join(', ')}</p>`:''}
   ${lv>=max?'<p style="color:#3ff2e0">Vollständig erwacht</p>':`<div class="row"><button class="btn" data-pv="gad" data-id="${id}">Vorschau</button>${id==='kosmos'?'<span class="sm" style="color:#ffd23f;align-self:center">◬ Nur für die Elite (Belohnung des Ordens)</span>':`<button class="btn ${prof.licht>=nx&&!need.length?'spg':''}" data-buy="${id}" data-exp="${lv}" ${prof.licht<nx||need.length?'disabled':''}>${fmt(nx)} ✦</button>`}</div>`}</div>`}).join('');
 else{const sec=S[tab];h=Object.entries(sec).map(([id,g],k)=>{const own=(prof.own||[]).includes(id),onx=tab==='mus'?prof.eq.mus===id:!!(prof.eq.fx||{})[id];
  return`<div class="spi ${LUX.has(id)?'lux':''}">${LUX.has(id)?'<span class="luxb">LUXUS</span>':''}${art(tab,id,k)}<b>${esc(g.n)}</b><p>${DESC[id]||''}</p>${own?`<button class="btn ${onx?'spg':''}" data-${tab==='mus'?'mus':'fx'}="${id}">${tab==='mus'?(onx?'Läuft · ausschalten':'Abspielen'):(onx?'An · ausschalten':'Einschalten')}</button>`:
   `<div class="row"><button class="btn" data-pv="${tab}" data-id="${id}">${tab==='mus'?'Anhören':'Vorschau'}</button><button class="btn ${prof.licht>=g.p?'spg':''}" data-buy="${id}" ${prof.licht<g.p?'disabled':''}>${fmt(g.p)} ✦</button></div>`}</div>`}).join('')}
 $('spItems').innerHTML=`<div class="spgrid">${h}</div>`}
async function shop(a){if(busy)return;busy=true;try{const s=await api('api_sp_shop',a);if(s){prof={...prof,...s};setLicht();base&&base.set(baseState());renderShop();
  if(a.act==='buy'&&!s.dup){base&&base.enlighten();myLight((sh().gad[a.id]||sh().mus[a.id]||sh().fx[a.id]||{n:''}).n+' erwacht',LUX.has(a.id));toast((sh().gad[a.id]||sh().mus[a.id]||sh().fx[a.id]||{n:''}).n+' erwacht ✦','#3ff2e0')}if(a.act!=='fx')music(prof.eq.mus)}}finally{busy=false}}
$('spItems').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SFX.init();
 if(b.dataset.pv){preview(b.dataset.pv,b.dataset.id);return}
 stopPreview(true);if(b.dataset.buy)shop({act:'buy',id:b.dataset.buy,...(b.dataset.exp!=null?{expect:+b.dataset.exp}:{})});
 else if(b.dataset.mus)shop({act:'music',id:prof.eq.mus===b.dataset.mus?'':b.dataset.mus});else if(b.dataset.fx)shop({act:'fx',id:b.dataset.fx})});
document.querySelectorAll('#spTabs .btn,.spnode').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;SFX.tap();renderShop();if(b.classList.contains('spnode'))$('spShop').scrollIntoView({behavior:'smooth',block:'nearest'})}));
$('spTryX').onclick=()=>stopPreview();$('spTryBuy').onclick=()=>{const id=$('spTryBuy').dataset.id,sec=$('spTryBuy').dataset.sec;stopPreview(true);shop({act:'buy',id,...(sec==='gad'?{expect:L(id)}:{})})};
$('spBack').onclick=()=>{stopPreview(true);music(prevMus);prevMus=null;stopRoom();renderStart()};

$('spHost').onclick=async()=>{const s=await api('api_sp_create');if(s)enter(s)};
$('spJoin').onclick=()=>{const c=$('spCode').value.trim().toUpperCase();if(c.length!==5)return toast('Bitte 5-stelligen Code eingeben','#ff4fd8');join(c)};

/* ---------- Raum ---------- */
async function join(c){const s=await api('api_sp_join',{code:c});if(s&&s.mode==='auge'&&window.AUGE)return AUGE.join(c);if(s)enter(s);else if(!code)home()}
function enter(s){stopPreview(true);code=s.code;try{history.replaceState(null,'',location.pathname+location.search+'#erwachen-'+code)}catch(e){}
 if(prevMus===null)prevMus=(APP.P.eq&&APP.P.eq.music)||'';apply(s);clearInterval(poll);poll=setInterval(()=>refresh(true),2000);if(un)un();un=NET.subscribeSpirit(s.rid,()=>refresh(true))}
function stopRoom(){for(const b in minis){Object.values(minis[b]).forEach(m=>m.base.destroy());for(const k in minis[b])delete minis[b][k];$(b).innerHTML='';$(b).dataset.room=''}clearInterval(poll);poll=null;if(un){un();un=null}code='';R=null;key='';try{if(/^#erwachen-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
let rq=false;async function refresh(quiet){if(!code||rq)return;rq=true;try{const s=await api('api_sp_state',{code},{quiet});if(s)apply(s)}finally{rq=false}}
function apply(s){if(!s||s.code!==code)return;R=s;off=s.now-Date.now();
 if(s.status==='lobby')return lobby();go('sSPlay');play()}
/* ---------- Basen aller Spieler (eigene zuerst, klar getrennt). Canvas bleibt bestehen, nur Werte werden aktualisiert ---------- */
const minis={};
function bases(boxId){const box=$(boxId),pl=[...(R.players||[])].sort((a,b)=>(b.me?1:0)-(a.me?1:0)),M=minis[boxId]||(minis[boxId]={});
 if(box.dataset.room!==String(R.rid)){Object.values(M).forEach(m=>m.base.destroy());for(const k in M)delete M[k];box.innerHTML='';box.dataset.room=R.rid}
 for(const p of pl){let m=M[p.id];if(!m){const el=document.createElement('div');el.className='spc'+(p.me?' me':'');el.innerHTML='<canvas></canvas><div class="spcl"></div>';box.appendChild(el);m=M[p.id]={el,base:SPBASE.mount(el.querySelector('canvas'),{mini:true})}}
  const b=p.base||{lvl:{},fx:{},erl:0},per=R.rounds&&R.players.length?Math.max(1,Math.round(R.rounds/R.players.length)):2;
  m.base.set({lvl:b.lvl||{},fx:b.fx||{},glow:R.status==='lobby'?0:Math.min(1,p.score/per)});
  const role=R.status==='playing'&&p.judge?'<span class="spt j">Beurteiler</span>':R.status==='playing'&&R.phase==='write'&&p.done?'<span class="spt d">✓ geschrieben</span>':'';
  m.el.classList.toggle('off',!p.online);
  m.el.querySelector('.spcl').innerHTML=`<b>${esc(p.name)}${p.me?' · deine Basis':''}</b>${role}<span>Erleuchtung ${b.erl||0} %${R.status!=='lobby'?` · <b style="color:var(--sp3)">${p.score} Punkt${p.score===1?'':'e'}</b>`:''}</span>`}
 for(const id in M)if(!pl.some(p=>p.id===id)){M[id].base.destroy();M[id].el.remove();delete M[id]}}
// Erleuchtung bei Punktgewinn: Basis des Gewinners leuchtet auf, wächst, Lichtfontäne – bei allen Spielern gleichzeitig
function enlighten(uid){for(const k in minis){const m=minis[k][uid];if(!m)continue;m.base.enlighten();m.el.classList.remove('erl');void m.el.offsetWidth;m.el.classList.add('erl');
  const f=document.createElement('div');f.className='spfloat';f.textContent='+1 ✦ Erleuchtung';m.el.appendChild(f);setTimeout(()=>f.remove(),2600);setTimeout(()=>m.el.classList.remove('erl'),3200)}}
function players(){return(R.players||[]).map(p=>`<span class="${p.judge?'j':p.done?'d':''} ${p.online?'':'off'}">${esc(p.name)}${p.me?' (du)':''}${p.judge&&R.status==='playing'?' · Beurteiler':''}${R.status!=='lobby'?` · ${p.score}`:''}${p.done&&R.phase==='write'?' ✓':''}</span>`).join('')}
function lobby(){go('sSLobby');$('slCode').textContent=R.code;bases('slPl');const n=R.players.filter(p=>p.online).length;
 $('slStart').classList.toggle('hide',!R.host);$('slLongL').classList.toggle('hide',!R.host);$('slStart').disabled=n<3;
 $('slHint').textContent=n<3?`Noch ${3-n} Spieler fehlen (online: ${n}).`:R.host?'Bereit. Du kannst beginnen.':'Warte, bis der Spielleiter beginnt.'}
$('slStart').onclick=async()=>{const s=await api('api_sp_start',{code,long:$('slLong').checked});if(s){SFX.coin();apply(s)}};
$('slLeave').onclick=$('sgLeave').onclick=async()=>{if(code)await api('api_sp_leave',{code},{quiet:true});home()};
$('slCopy').onclick=async()=>{const link=location.origin+location.pathname+'#erwachen-'+code;try{await navigator.clipboard.writeText(`Komm zum Spirituellen Erwachen! Code ${code}: ${link}`);$('slCopy').textContent='Einladung kopiert'}catch(e){$('slCopy').textContent=link}};

/* ---------- Spiel ---------- */
const WHY={keine_antworten:'Niemand hat rechtzeitig geantwortet.',zeit_beurteiler:'Der Beurteiler hat nicht rechtzeitig gewählt – kein Punkt in dieser Runde.',beurteiler_weg:'Der Beurteiler ist nicht mehr da – kein Punkt in dieser Runde.'};
function play(){bases('sgPl');
 if(R.status==='ended')return ended();
 const me=R.players.find(p=>p.me)||{},jn=(R.players.find(p=>p.judge)||{}).name||'?';
 $('sgRound').textContent=`Frage ${R.round+1} von ${R.rounds}${R.theme&&R.theme!=='gemischt'?' · '+R.theme:''}`;$('sgQ').textContent=R.q||(R.reveal&&R.reveal.q)||'';
 $('sgRole').innerHTML=R.isJudge?'<b style="color:#ffc95a">Du bist Beurteiler.</b> Du wählst die Antwort, die dich am meisten berührt.':`Beurteiler: <b style="color:#ffc95a">${esc(jn)}</b>`;
 const k=[R.round,R.phase].join(':');
 if(R.phase==='write'){
  if(R.isJudge){$('sgBody').innerHTML=`<p style="color:#cbbcff">Die anderen schreiben gerade. <b id="sgCnt">${R.written} von ${R.need}</b> fertig.</p>`}
  else if(k!==key){$('sgBody').innerHTML=`<textarea id="sgTxt" maxlength="280" placeholder="Deine Antwort (anonym bis zur Auflösung)"></textarea>
   <div class="row" style="justify-content:space-between;align-items:center;margin-top:8px"><span class="sm" style="color:#cbbcff" id="sgLen">0 / 280</span><button class="btn spg" id="sgSend">Abgeben</button></div><p class="sm" id="sgSent" style="color:#3ff2e0"></p>`;
   const ta=$('sgTxt');ta.value=R.mine||draft;ta.oninput=()=>{draft=ta.value;$('sgLen').textContent=ta.value.length+' / 280'};ta.oninput();
   $('sgSend').onclick=async()=>{const t=ta.value.trim();if(t.length<2)return toast('Bitte schreib eine Antwort','#ff4fd8');const s=await api('api_sp_answer',{code,round:R.round,text:t});if(s){SFX.pick();apply(s)}}}
  if(!R.isJudge&&$('sgSent'))$('sgSent').textContent=R.mine?`✓ Abgegeben (${R.written} von ${R.need}). Du kannst bis zum Ende noch ändern.`:`${R.written} von ${R.need} haben abgegeben.`;
  if(R.isJudge&&$('sgCnt'))$('sgCnt').textContent=`${R.written} von ${R.need}`}
 else if(R.phase==='judge'&&k!==key){draft='';
  $('sgBody').innerHTML=(R.isJudge?'<p style="color:#ffc95a;margin:0">Tippe auf die Antwort, die dir am besten gefällt. Namen siehst du erst danach.</p>':'<p style="color:#cbbcff;margin:0">Der Beurteiler liest. Die Antworten sind anonym.</p>')+
   `<div class="spans">${(R.answers||[]).map(a=>`<button class="spa ${R.isJudge?'pick':''} ${a.mine?'mine':''}" data-tok="${esc(a.tok)}" ${R.isJudge?'':'tabindex="-1"'}>${esc(a.text)}${a.mine?'<small>deine Antwort</small>':''}</button>`).join('')}</div>`;
  if(R.isJudge)$('sgBody').querySelectorAll('.spa').forEach(b=>b.onclick=async()=>{if(busy)return;busy=true;try{const s=await api('api_sp_pick',{code,round:R.round,tok:b.dataset.tok});if(s){SFX.coin();apply(s)}}finally{busy=false}})}
 else if(R.phase==='reveal'&&k!==key){const rv=R.reveal||{},mine=rv.winner===R.me;
  $('sgBody').innerHTML=(rv.winner?`<p style="margin:0;font-weight:800;color:#ffc95a">${mine?'✦ Deine Antwort hat gewonnen!':esc(rv.judgeName||'')+' wählt die Antwort von '+esc(rv.winName||'')+'.'}</p>`:`<p style="margin:0;color:#ff9ad8">${WHY[rv.why]||'Kein Punkt in dieser Runde.'}</p>`)+
   `<div class="spans">${(rv.answers||[]).map(a=>`<div class="spa ${a.win?'win':''}">${esc(a.text)}<small>— ${esc(a.name)}${a.win?' · ✦ +1 Punkt':''}</small></div>`).join('')}</div>`+
   ((R.host||R.isJudge)&&R.round+1<R.rounds?`<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn spg" id="sgNext">Nächste Frage</button></div>`:'')+(R.round+1>=R.rounds?'<p class="sm" style="color:#cbbcff">Gleich kommt die Auswertung …</p>':'');
  if(rv.winner)enlighten(rv.winner);if(mine)myLight('Erleuchtung · +1 Punkt');if($('sgNext'))$('sgNext').onclick=async()=>{const s=await api('api_sp_next',{code,round:R.round});if(s)apply(s)};
  const nj=R.players.find(p=>p.id===R.nextJudge);if(nj&&R.round+1<R.rounds)$('sgBody').insertAdjacentHTML('beforeend',`<p class="sm" style="color:#cbbcff">Nächster Beurteiler: ${esc(nj.name)}${nj.me?' (du)':''}</p>`)}
 key=k}
function ended(){const F=R.final||{st:[]},st=F.standings||[],me=st.find(x=>x.id===R.me)||{};clearInterval(poll);poll=null;if(key!=='ended'&&me.win)myLight(F.tie?'Geteilter Sieg · +'+fmt(me.licht)+' ✦':'Höchste Erleuchtung · +'+fmt(me.licht)+' ✦',true);
 $('sgRound').textContent=`${F.rounds||R.rounds} Fragen`;$('sgTimer').textContent='';$('sgRole').textContent='Auswertung';$('sgQ').textContent=me.win?(F.tie?'Geteilter Sieg ✦':'Du bist am weitesten erwacht ✦'):'Das Erwachen ist vorbei';
 $('sgBody').innerHTML=`<div class="spans">${st.map(x=>`<div class="spa ${x.win?'win':''}"><b>${x.rank}. ${esc(x.name)}</b>${x.id===R.me?' (du)':''}<small>${x.score} Punkt${x.score===1?'':'e'} · +${fmt(x.licht)} ✦ Relikte</small></div>`).join('')}</div>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="btn spg" id="sgHome">Zur spirituellen Basis</button></div>`;
 $('sgHome').onclick=()=>home();key='ended'}
// Timer: zeigt die Server-Frist (der Server entscheidet, die Anzeige ist nur Hilfe)
setInterval(()=>{if(!R||R.status!=='playing'||!R.deadline||$('sSPlay').classList.contains('hide'))return;const s=Math.max(0,Math.ceil((R.deadline-(Date.now()+off))/1000)),el=$('sgTimer');
 el.textContent=R.phase==='reveal'?`weiter in ${s} s`:`${s} s`;el.classList.toggle('low',s<=10&&R.phase!=='reveal');if(s===0&&!rq)refresh(true)},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code)refresh(true)});
return{home,join}})();
