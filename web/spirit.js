/* Endzeit – Spielmodus „Spirituelles Erwachen“ (Oberfläche).
   Alle Regeln, Zeiten und Belohnungen entscheidet der Server (api_sp_*). Diese Datei zeigt nur an.
   Nutzt aus app.js: $, esc, api, toast, show, SFX, P, NET, renderStart, wait. */
window.SP=(()=>{
const{$,esc,api,toast,show,renderStart}=window.APP;
let prof=null,code='',R=null,off=0,poll=null,un=null,base=null,tab='gad',key='',draft='',busy=false,prevMus=null;
const sh=()=>prof&&prof.shop||{gad:{},mus:{},fx:{}};
const L=k=>+((prof&&prof.lvl)||{})[k]||0;
const fmt=n=>Number(n||0).toLocaleString('de-DE');
const DESC={ring:'Ein weiterer Ring um den Kern. Dreht sich gegenläufig.',insel:'Neue schwebende Inseln tauchen auf.',waechter:'Maschinenelfen bewachen den Kern.',knoten:'Glasfaser-Knoten und mehr leuchtende Wurzeln.',kugel:'Das Endziel: die Kugel des Erwachens über dem Kern.',
 sp_medi:'Ruhige Flächen, langsamer Atem.',sp_drone:'Tiefer Drone mit funkelnden Tönen.',sp_erw:'Eine sanfte, aufsteigende Melodie.',sp_elfen:'Vielstimmiger, schwebender Chor.',
 aura:'Alle 5 Sekunden eine türkise Welle aus dem Kern.',mandala:'Kleine Mandalas schweben herab.',sporen:'Viele bunte Lichtsporen steigen auf.',puls:'Der Himmel wechselt langsam die Farbe.',herz:'Der Kern schlägt wie ein Herz.'};
function baseState(){return{lvl:{...(prof.lvl||{})},fx:{...((prof.eq||{}).fx||{})}}}
function setLicht(){$('spLicht').innerHTML=`${fmt(prof.licht)} ✦ <small>Licht</small>`}
function music(id){try{SFX.music(id||'')}catch(e){}}

/* ---------- Basis und Shops ---------- */
async function home(){const s=await api('api_sp_me');if(!s)return;prof=s;stopRoom();show('sSpirit');setLicht();
 if(prevMus===null)prevMus=(APP.P.eq&&APP.P.eq.music)||'';music(prof.eq.mus);
 if(!base)base=SPBASE.mount($('spCv'));base.set(baseState());renderShop();
 $('spResume').innerHTML=s.active?`<button class="btn" style="width:100%;margin-top:8px" id="spRes">Zurück in Raum ${esc(s.active)}</button>`:'';
 if(s.active)$('spRes').onclick=()=>join(s.active)}
function renderShop(){const S=sh();document.querySelectorAll('#spTabs .btn,.spnode').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));let h='';
 if(tab==='gad')h=Object.entries(S.gad).map(([id,g])=>{const lv=L(id),max=g.p.length,nx=g.p[lv],need=Object.entries(g.need||{}).filter(([k,v])=>L(k)<v);
  return`<div class="spi"><b>${esc(g.n)} <span class="sm" style="color:#cbbcff">Stufe ${lv}/${max}</span></b><p>${DESC[id]||''}</p>${need.length?`<p style="color:#ff9ad8">Braucht: ${need.map(([k,v])=>esc(S.gad[k].n)+' '+v).join(', ')}</p>`:''}
   ${lv>=max?'<p style="color:#3ff2e0">Vollständig erwacht</p>':`<button class="btn ${prof.licht>=nx&&!need.length?'spg':''}" data-buy="${id}" data-exp="${lv}" ${prof.licht<nx||need.length?'disabled':''}>${fmt(nx)} ✦</button>`}</div>`}).join('');
 else{const sec=S[tab];h=Object.entries(sec).map(([id,g])=>{const own=(prof.own||[]).includes(id),onx=tab==='mus'?prof.eq.mus===id:!!(prof.eq.fx||{})[id];
  return`<div class="spi"><b>${esc(g.n)}</b><p>${DESC[id]||''}</p>${own?`<button class="btn ${onx?'spg':''}" data-${tab==='mus'?'mus':'fx'}="${id}">${tab==='mus'?(onx?'Läuft · ausschalten':'Abspielen'):(onx?'An · ausschalten':'Einschalten')}</button>`:
   `<button class="btn ${prof.licht>=g.p?'spg':''}" data-buy="${id}" ${prof.licht<g.p?'disabled':''}>${fmt(g.p)} ✦</button>`}</div>`}).join('')}
 $('spItems').innerHTML=`<div class="spgrid">${h}</div>`}
async function shop(a){if(busy)return;busy=true;try{const s=await api('api_sp_shop',a);if(s){prof={...prof,...s};setLicht();base&&base.set(baseState());renderShop();
  if(a.act==='buy'&&!s.dup){SFX.coin();toast((sh().gad[a.id]||sh().mus[a.id]||sh().fx[a.id]||{n:''}).n+' erwacht ✦','#3ff2e0')}if(a.act!=='fx')music(prof.eq.mus)}}finally{busy=false}}
$('spItems').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;SFX.init();
 if(b.dataset.buy)shop({act:'buy',id:b.dataset.buy,...(b.dataset.exp!=null?{expect:+b.dataset.exp}:{})});
 else if(b.dataset.mus)shop({act:'music',id:prof.eq.mus===b.dataset.mus?'':b.dataset.mus});else if(b.dataset.fx)shop({act:'fx',id:b.dataset.fx})});
document.querySelectorAll('#spTabs .btn,.spnode').forEach(b=>b.addEventListener('click',()=>{tab=b.dataset.tab;SFX.tap();renderShop();if(b.classList.contains('spnode'))$('spShop').scrollIntoView({behavior:'smooth',block:'nearest'})}));
$('spBack').onclick=()=>{music(prevMus);prevMus=null;stopRoom();renderStart()};
$('bSpirit').onclick=()=>{SFX.init();home()};
$('spHost').onclick=async()=>{const s=await api('api_sp_create');if(s)enter(s)};
$('spJoin').onclick=()=>{const c=$('spCode').value.trim().toUpperCase();if(c.length!==5)return toast('Bitte 5-stelligen Code eingeben','#ff4fd8');join(c)};

/* ---------- Raum ---------- */
async function join(c){const s=await api('api_sp_join',{code:c});if(s)enter(s);else if(!code)home()}
function enter(s){code=s.code;try{history.replaceState(null,'',location.pathname+location.search+'#erwachen-'+code)}catch(e){}
 if(prevMus===null)prevMus=(APP.P.eq&&APP.P.eq.music)||'';apply(s);clearInterval(poll);poll=setInterval(()=>refresh(true),2000);if(un)un();un=NET.subscribeSpirit(s.rid,()=>refresh(true))}
function stopRoom(){clearInterval(poll);poll=null;if(un){un();un=null}code='';R=null;key='';try{if(/^#erwachen-/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)}catch(e){}}
let rq=false;async function refresh(quiet){if(!code||rq)return;rq=true;try{const s=await api('api_sp_state',{code},{quiet});if(s)apply(s)}finally{rq=false}}
function apply(s){if(!s||s.code!==code)return;R=s;off=s.now-Date.now();
 if(s.status==='lobby')return lobby();show('sSPlay');play()}
function players(){return(R.players||[]).map(p=>`<span class="${p.judge?'j':p.done?'d':''} ${p.online?'':'off'}">${esc(p.name)}${p.me?' (du)':''}${p.judge&&R.status==='playing'?' · Beurteiler':''}${R.status!=='lobby'?` · ${p.score}`:''}${p.done&&R.phase==='write'?' ✓':''}</span>`).join('')}
function lobby(){show('sSLobby');$('slCode').textContent=R.code;$('slPl').innerHTML=players();const n=R.players.filter(p=>p.online).length;
 $('slStart').classList.toggle('hide',!R.host);$('slStart').disabled=n<3;
 $('slHint').textContent=n<3?`Noch ${3-n} Spieler fehlen (online: ${n}).`:R.host?'Bereit. Du kannst beginnen.':'Warte, bis der Spielleiter beginnt.'}
$('slStart').onclick=async()=>{const s=await api('api_sp_start',{code});if(s){SFX.coin();apply(s)}};
$('slLeave').onclick=$('sgLeave').onclick=async()=>{if(code)await api('api_sp_leave',{code},{quiet:true});home()};
$('slCopy').onclick=async()=>{const link=location.origin+location.pathname+'#erwachen-'+code;try{await navigator.clipboard.writeText(`Komm zum Spirituellen Erwachen! Code ${code}: ${link}`);$('slCopy').textContent='Einladung kopiert'}catch(e){$('slCopy').textContent=link}};

/* ---------- Spiel ---------- */
const WHY={keine_antworten:'Niemand hat rechtzeitig geantwortet.',zeit_beurteiler:'Der Beurteiler hat nicht rechtzeitig gewählt – kein Punkt in dieser Runde.',beurteiler_weg:'Der Beurteiler ist nicht mehr da – kein Punkt in dieser Runde.'};
function play(){$('sgPl').innerHTML=players();
 if(R.status==='ended')return ended();
 const me=R.players.find(p=>p.me)||{},jn=(R.players.find(p=>p.judge)||{}).name||'?';
 $('sgRound').textContent=`Frage ${R.round+1} von ${R.rounds}`;$('sgQ').textContent=R.q||(R.reveal&&R.reveal.q)||'';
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
  if(mine)SFX.coin();if($('sgNext'))$('sgNext').onclick=async()=>{const s=await api('api_sp_next',{code,round:R.round});if(s)apply(s)};
  const nj=R.players.find(p=>p.id===R.nextJudge);if(nj&&R.round+1<R.rounds)$('sgBody').insertAdjacentHTML('beforeend',`<p class="sm" style="color:#cbbcff">Nächster Beurteiler: ${esc(nj.name)}${nj.me?' (du)':''}</p>`)}
 key=k}
function ended(){const F=R.final||{st:[]},st=F.standings||[],me=st.find(x=>x.id===R.me)||{};clearInterval(poll);poll=null;
 $('sgRound').textContent=`${F.rounds||R.rounds} Fragen`;$('sgTimer').textContent='';$('sgRole').textContent='Auswertung';$('sgQ').textContent=me.win?(F.tie?'Geteilter Sieg ✦':'Du bist am weitesten erwacht ✦'):'Das Erwachen ist vorbei';
 $('sgBody').innerHTML=`<div class="spans">${st.map(x=>`<div class="spa ${x.win?'win':''}"><b>${x.rank}. ${esc(x.name)}</b>${x.id===R.me?' (du)':''}<small>${x.score} Punkt${x.score===1?'':'e'} · +${fmt(x.licht)} ✦ Licht</small></div>`).join('')}</div>
  <div class="row" style="justify-content:center;margin-top:12px"><button class="btn spg" id="sgHome">Zur spirituellen Basis</button></div>`;
 $('sgHome').onclick=()=>home();key='ended'}
// Timer: zeigt die Server-Frist (der Server entscheidet, die Anzeige ist nur Hilfe)
setInterval(()=>{if(!R||R.status!=='playing'||!R.deadline||$('sSPlay').classList.contains('hide'))return;const s=Math.max(0,Math.ceil((R.deadline-(Date.now()+off))/1000)),el=$('sgTimer');
 el.textContent=R.phase==='reveal'?`weiter in ${s} s`:`${s} s`;el.classList.toggle('low',s<=10&&R.phase!=='reveal');if(s===0&&!rq)refresh(true)},250);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&code)refresh(true)});
return{home,join}})();
