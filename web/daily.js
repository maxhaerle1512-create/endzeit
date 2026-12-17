/* Endzeit – Tagesfrage (Endzeit, Erwachen, DAS AUGE). Seit 1.2 eine Frage pro Tag für alle Modi, das Thema wechselt täglich.
   Erst antworten, dann die Antworten der anderen durchscrollen wie bei TikTok (eine Antwort pro Bildschirm).
   Doppeltippen oder Herz = Like, Fahne = Melden. Der Server entscheidet, wer was sehen darf (api_d_*). */
window.DAILY=(()=>{
const{$,esc,toast}=window.APP;
const api=(fn,a,o)=>window.APP.api(fn,a,o).catch(()=>null);
const BOX={sEndzeit:'endzeit',sSpirit:'erwachen',sAuge:'auge'};
const TITLE={endzeit:'☢ Tagesfrage · Thema heute: Endzeit',erwachen:'✦ Tagesfrage · Thema heute: Erwachen',auge:'◉ Tagesfrage · Thema heute: Das Auge'};
let mode='',T=null,items=[],total=0,loading=false;
const fmt=n=>Number(n||0).toLocaleString('de-DE');
// Kästchen im jeweiligen Modus
async function onShow(id){const m=BOX[id];if(!m)return;const el=document.querySelector(`[data-dq="${m}"]`);if(!el)return;const t=await api('api_d_today',{mode:m},{quiet:true});if(!t)return;
 el.innerHTML=`<span class="dqk">${TITLE[t.mode]||TITLE[m]}</span><p class="dqq">${esc(t.q)}</p>
  <p class="sm" style="margin:0">${t.mine?`✓ Du hast geantwortet · ${fmt(t.count)} Antwort${t.count===1?'':'en'} heute`:`${fmt(t.count)} haben schon geantwortet. Du siehst ihre Antworten, sobald du selbst geschrieben hast.`}</p>
  ${t.best?`<p class="dqbest">Gestern vorn (${fmt(t.best.likes)} ♥): „${esc(t.best.text)}“ – ${esc(t.best.name)}</p>`:''}
  <button class="btn dqgo">${t.mine?'Antworten durchscrollen ↕':'Antworten & mitreden'}</button>`;
 el.querySelector('.dqgo').onclick=()=>open(m)}
async function open(m){mode=m;T=await api('api_d_today',{mode:m});if(!T)return;const o=$('dqOv');o.dataset.mode=m;o.classList.remove('hide');document.body.style.overflow='hidden';
 $('dqTitle').textContent=TITLE[T.mode]||TITLE[m];T.mine?feed():write()}
function close(){$('dqOv').classList.add('hide');document.body.style.overflow='';const id=Object.keys(BOX).find(k=>BOX[k]===mode);if(id)onShow(id)}
function write(){$('dqBody').innerHTML=`<div class="dqwrite"><p class="dqbig">${esc(T.q)}</p>
  <textarea id="dqTxt" maxlength="500" placeholder="Was ist deine Meinung? (Die anderen sehen deinen Namen.)">${esc(T.mine?T.mine.text:'')}</textarea>
  <div class="row" style="justify-content:space-between;align-items:center"><span class="sm" id="dqLen">0 / 500</span><button class="btn pri" id="dqSend">Abschicken</button></div>
  <p class="sm" style="opacity:.75">${fmt(T.count)} Antworten warten. Du kannst sie sehen, sobald du abgeschickt hast.</p></div>`;
 const ta=$('dqTxt');ta.oninput=()=>$('dqLen').textContent=ta.value.length+' / 500';ta.oninput();ta.focus();
 $('dqSend').onclick=async()=>{const t=ta.value.trim();if(t.length<3)return toast('Schreib ein paar Worte mehr','#ff4fd8');const r=await api('api_d_answer',{mode,text:t});if(r){T=r;try{SFX.coin()}catch(e){}feed()}}}
async function feed(){items=[];total=0;$('dqBody').innerHTML=`<div class="dqfeed" id="dqFeed"></div>`;await more();
 const f=$('dqFeed');f.onscroll=()=>{const i=Math.round(f.scrollTop/f.clientHeight);$('dqPos').textContent=items.length?`${Math.min(i+1,items.length)} / ${total}`:'';if(i>=items.length-3)more()};f.onscroll()}
let lastEnd=0;
// Am Ende wird alle paar Sekunden nachgeschaut, ob neue Antworten dazugekommen sind
async function more(){if(loading)return;if(total&&items.length>=total&&Date.now()-lastEnd<5000)return;loading=true;try{const r=await api('api_d_feed',{mode,offset:items.length,limit:10},{quiet:true});if(!r)return;total=r.total;
  const f=$('dqFeed');if(!f)return;const start=items.length;items.push(...r.items);
  if(start===0)f.innerHTML=`<section class="dqcard dqhead"><p class="dqbig">${esc(T.q)}</p><p>Deine Antwort: „${esc(T.mine.text)}“</p><button class="btn" id="dqEdit">Ändern</button><p class="dqhint">↓ Wisch nach oben für die Antworten der anderen</p></section>`;
  const end=$('dqEnd');const html=r.items.map(x=>`<section class="dqcard ${x.mine?'mine':''}" data-id="${x.id}"><blockquote>${esc(x.text)}</blockquote><cite>— ${esc(x.name)}${x.mine?' (du)':''}</cite>
   <div class="dqact">${x.mine?`<span class="dqheart on">♥ ${fmt(x.likes)}</span>`:`<button class="dqheart ${x.liked?'on':''}" data-like="${x.id}" aria-label="Gefällt mir">♥ <span>${fmt(x.likes)}</span></button><button class="dqflag" data-rep="${x.id}" ${x.reported?'disabled':''} aria-label="Melden">⚑</button>`}</div></section>`).join('');end?end.insertAdjacentHTML('beforebegin',html):f.insertAdjacentHTML('beforeend',html);
  if(start===0&&$('dqEdit'))$('dqEdit').onclick=write;
  if(items.length>=total){lastEnd=Date.now();if(!$('dqEnd')){f.insertAdjacentHTML('beforeend',`<section class="dqcard dqhead" id="dqEnd"><p class="dqbig">Das war's – für den Moment.</p><p>Neue Antworten tauchen hier auf, sobald jemand schreibt. Morgen kommt eine neue Frage.</p><button class="btn" id="dqDone">Schließen</button></section>`);$('dqDone').onclick=close}}
  f.querySelectorAll('[data-like]:not([data-b])').forEach(b=>{b.dataset.b=1;b.onclick=()=>like(b)});
  f.querySelectorAll('[data-rep]:not([data-b])').forEach(b=>{b.dataset.b=1;b.onclick=()=>report(b)});
  f.querySelectorAll('.dqcard[data-id]:not([data-b])').forEach(c=>{c.dataset.b=1;c.ondblclick=()=>{const b=c.querySelector('[data-like]');if(b&&!b.classList.contains('on'))like(b)}})}finally{loading=false}}
async function like(b){const r=await api('api_d_like',{id:+b.dataset.like});if(!r)return;b.classList.toggle('on',r.liked);b.querySelector('span').textContent=fmt(r.likes);
 if(r.liked){try{SFX.pick()}catch(e){}const h=document.createElement('i');h.className='dqpop';h.textContent='♥';b.closest('.dqcard').appendChild(h);setTimeout(()=>h.remove(),900)}}
async function report(b){const r=await api('api_d_report',{id:+b.dataset.rep});if(r){b.disabled=true;toast('Danke. Ab 3 Meldungen wird die Antwort ausgeblendet.','#ff4fd8')}}
$('dqClose').onclick=close;
return{onShow,open}})();
