/* Endzeit – Sound (WebAudio-Synthese, keine Dateien) */
window.SFX=(()=>{
let ac=null,master=null,nb=null,on=true,amb=null;
try{on=localStorage.getItem('dk_snd')!=='0'}catch(e){}
let tag=null,unlocked=false;
function silentWav(){const n=8000,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 return URL.createObjectURL(new Blob([b],{type:'audio/wav'}))}
function init(){try{if(navigator.audioSession&&navigator.audioSession.type!=='playback')navigator.audioSession.type='playback'}catch(e){}
 if(!ac){try{ac=new(window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=on?.8:0;
  const comp=ac.createDynamicsCompressor();master.connect(comp);comp.connect(ac.destination)}catch(e){ac=null;return}}
 if(ac.state!=='running'){try{const r=ac.resume();if(r&&r.catch)r.catch(()=>{})}catch(e){}}
 if(!unlocked){try{const b=ac.createBuffer(1,1,22050),src=ac.createBufferSource();src.buffer=b;src.connect(ac.destination);src.start(0)}catch(e){}
  // iPhone: ein stummes HTML-Audio im Loop sorgt dafür, dass WebAudio auch im Lautlos-Modus hörbar ist
  try{if(!tag){tag=document.createElement('audio');tag.setAttribute('playsinline','');tag.setAttribute('x-webkit-airplay','deny');tag.loop=true;tag.preload='auto';tag.src=silentWav();tag.volume=0.01}const pr=tag.play();if(pr&&pr.catch)pr.catch(()=>{})}catch(e){}
  if(ac.state==='running')unlocked=true}
 if(want&&ac.state==='running'){const w=want;want=null;music(w)}}
['touchend','click','keydown','pointerup','mousedown'].forEach(ev=>document.addEventListener(ev,init,{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ac&&ac.state!=='running'){try{ac.resume()}catch(e){}}});
const T=()=>ac.currentTime;
const noise=()=>{if(!nb){nb=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const a=nb.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}const s=ac.createBufferSource();s.buffer=nb;s.loop=true;return s};
const env=(g,st,a,peak,d)=>{g.gain.setValueAtTime(.0001,st);g.gain.exponentialRampToValueAtTime(peak,st+a);g.gain.exponentialRampToValueAtTime(.0001,st+a+d)};
const ok=()=>ac&&on;
let sty={};const STY={kristall:{type:'sine',fm:1.9,dm:.75,vm:1.1,sw:1.3},std:{},retro:{type:'square',dm:.7,q:8,bm:.8},heavy:{fm:.55,dm:1.5,vm:1.25,bm:1.5},scifi:{type:'sawtooth',fm:1.5,sw:2.2,dm:1.1,bm:.9}};
function boom(k=1,dl=0){if(!ok())return;k*=sty.bm||1;const st=T()+dl,n=noise(),f=ac.createBiquadFilter(),g=ac.createGain();f.type='lowpass';f.frequency.setValueAtTime(1400*k,st);f.frequency.exponentialRampToValueAtTime(50,st+1.6*k);env(g,st,.008,.9*k,1.8*k);n.connect(f).connect(g).connect(master);n.start(st);n.stop(st+2.2*k);
 const o=ac.createOscillator(),g2=ac.createGain();o.type='sine';o.frequency.setValueAtTime(95,st);o.frequency.exponentialRampToValueAtTime(26,st+1.3);env(g2,st,.008,Math.min(1,k),1.5);o.connect(g2).connect(master);o.start(st);o.stop(st+1.7)}
function siren(d=2.6){if(!ok())return;const st=T(),o=ac.createOscillator(),l=ac.createOscillator(),lg=ac.createGain(),f=ac.createBiquadFilter(),g=ac.createGain();o.type='sawtooth';o.frequency.value=720;l.frequency.value=.7;lg.gain.value=240;l.connect(lg).connect(o.frequency);f.type='lowpass';f.frequency.value=1800;
 g.gain.setValueAtTime(.0001,st);g.gain.exponentialRampToValueAtTime(.18,st+.25);g.gain.setValueAtTime(.18,st+d-.3);g.gain.exponentialRampToValueAtTime(.0001,st+d);o.connect(f).connect(g).connect(master);o.start(st);l.start(st);o.stop(st+d);l.stop(st+d)}
function tone(f0,f1,d,type='square',v=.15,dl=0){if(!ok())return;if(sty.type)type=sty.type;const fm=sty.fm||1;f0*=fm;f1*=fm*(sty.sw||1);d*=sty.dm||1;v=Math.min(.9,v*(sty.vm||1));const st=T()+dl,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,st);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),st+d);env(g,st,.005,v,d);o.connect(g).connect(master);o.start(st);o.stop(st+d+.05)}
function nz(d,type,f0,f1,v=.4,dl=0,q=1){if(!ok())return;f0*=sty.fm||1;f1*=sty.fm||1;d*=sty.dm||1;if(sty.q){q=sty.q;type='bandpass'}const st=T()+dl,n=noise(),f=ac.createBiquadFilter(),g=ac.createGain();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,st);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),st+d);env(g,st,.02,v,d);n.connect(f).connect(g).connect(master);n.start(st);n.stop(st+d+.1)}

/* ---------- Musik (generativ) ---------- */
let mus=null,musId='drone',want=null;
const N0=(f,t,d,type,v,dest,cut)=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+Math.min(.02,d/4));g.gain.exponentialRampToValueAtTime(.0001,t+d);
 if(cut){const fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=cut;o.connect(fl).connect(g)}else o.connect(g);g.connect(dest);o.start(t);o.stop(t+d+.05)};
const PAD=(f,t,d,v,dest,cut=900)=>{const g=ac.createGain(),fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=cut;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+d*.35);g.gain.exponentialRampToValueAtTime(.0001,t+d);fl.connect(g).connect(dest);
 [-7,0,7].forEach(dt=>{const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=dt;o.connect(fl);o.start(t);o.stop(t+d+.05)})};
const KICK=(t,dest,v=.9)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(40,t+.15);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.connect(g).connect(dest);o.start(t);o.stop(t+.32)};
const NZ=(t,d,type,f,v,dest)=>{const n=noise(),fl=ac.createBiquadFilter(),g=ac.createGain();fl.type=type;fl.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);n.connect(fl).connect(g).connect(dest);n.start(t);n.stop(t+d+.02)};
const TOM=(t,f,dest,v=.7)=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.55,t+.35);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+.45);o.connect(g).connect(dest);o.start(t);o.stop(t+.5);NZ(t,.06,'bandpass',900,v*.3,dest)};
const ROOT=[110,87.31,130.81,98],MIN=[1,1.189,1.498,2];
const TRACKS={
 synth:{bpm:100,step(i,t,d,sp){const bar=Math.floor(i/16)%4,r=ROOT[bar],s=i%16;if(s%4===0)KICK(t,d,.8);if(s%4===2)NZ(t,.05,'highpass',7000,.18,d);if(s===4||s===12)NZ(t,.18,'bandpass',1800,.35,d);
  if(s%2===0)N0(r/2,t,sp*1.8,'sawtooth',.22,d,420);N0(r*2*MIN[(s*3)%4]*(s%8>5?2:1),t,sp*.9,'sawtooth',.07,d,2200)}},
 heart:{bpm:60,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if(s%4===0){N0(62,t,.18,'sine',.8,d);N0(58,t+.24,.16,'sine',.55,d)}if(s===0)PAD(ROOT[bar],t,sp*16,.12,d,700);if(s===8)N0(ROOT[bar]*4*MIN[2],t,1.6,'sine',.05,d)}},
 geiger:{bpm:128,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if(s%4===0)KICK(t,d,.9);if(s%4===2)N0(55*(bar===3?1.189:1),t,sp*1.6,'sawtooth',.28,d,300);
  const c=Math.random()<.45?1:Math.random()<.3?3:0;for(let k=0;k<c;k++)NZ(t+Math.random()*sp,.012,'highpass',4000,.35,d);if(s===14&&bar%2)N0(880,t,.3,'square',.05,d,3000)}},
 choir:{bpm:50,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4,r=ROOT[bar];if(s===0){PAD(r,t,sp*17,.09,d,1100);PAD(r*MIN[1],t,sp*17,.06,d,1100);PAD(r*MIN[2],t,sp*17,.06,d,1100);N0(r/2,t,sp*16,'sine',.25,d)}
  if(s===6||s===10)N0(r*4*MIN[(s/2)%4|0],t,sp*5,'sine',.035,d)}},
 sirene:{bpm:70,step(i,t,d,sp){const s=i%32,bar=Math.floor(i/32)%2;if(s===0){N0(55,t,sp*32,'sawtooth',.1,d,180);const o=ac.createOscillator(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();
  o.type='triangle';o.frequency.value=440;l.frequency.value=.12;lg.gain.value=160;l.connect(lg).connect(o.frequency);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.05,t+2);g.gain.exponentialRampToValueAtTime(.0001,t+sp*30);o.connect(g).connect(d);o.start(t);l.start(t);o.stop(t+sp*31);l.stop(t+sp*31)}
  if(s%8===4)NZ(t,.6,'bandpass',1200+bar*400,.06,d)}},
 funk:{bpm:76,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4,r=ROOT[bar];if(s===0||s===10)KICK(t,d,.6);if(s===4||s===12)NZ(t,.12,'bandpass',2200,.22,d);if(s%2===1)NZ(t,.03,'highpass',8000,.08,d);
  if(s===0)PAD(r*2,t,sp*16,.05,d,800);if([0,3,7,10].includes(s))N0(r*4*MIN[(s+bar)%4],t,sp*1.5,'triangle',.05,d,1400);if(Math.random()<.15)NZ(t,.05,'bandpass',3000,.04,d)}},
 symph:{bpm:66,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%8,r=[110,98,87.31,82.41,110,130.81,98,82.41][bar];if(s===0){PAD(r,t,sp*17,.1,d,1200);PAD(r*1.5,t,sp*17,.07,d,1400);PAD(r*2,t,sp*17,.06,d,1800);N0(r/2,t,sp*16,'sawtooth',.18,d,200)}
  if([0,6,8,14].includes(s))TOM(t,s===0?70:90,d,.5);if(s%4===2)N0(r*4*MIN[(s/2+bar)%4|0],t,sp*3,'sawtooth',.05,d,2400);if(bar===7&&s>=8)NZ(t,.2,'bandpass',1500+s*100,.1,d)}},
 // Spirituelles Erwachen: ruhige, schwebende Klangteppiche
 sp_medi:{bpm:48,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4,r=[130.81,110,146.83,98][bar];if(s===0){PAD(r,t,sp*17,.07,d,700);N0(r/2,t,sp*16,'sine',.18,d)}
  if(s%4===2)N0(r*[2,3,4,3][s/4|0],t,sp*6,'sine',.03,d)}},
 sp_drone:{bpm:56,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%8;if(s===0){N0(55,t,sp*16.5,'sawtooth',.1,d,220+bar*40);N0(82.4,t,sp*16.5,'sawtooth',.06,d,300)}
  if(s%2===1)N0([440,523,659,784,880,659][(i*7)%6]*(bar%2?1.5:1),t,sp*1.4,'triangle',.025,d,1800);if(s===8)NZ(t,2.4,'bandpass',600+bar*80,.05,d)}},
 sp_erw:{bpm:64,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4,sc=[261.6,293.7,329.6,392,440,523.3];if(s===0)PAD([65.4,73.4,55,87.3][bar],t,sp*17,.08,d,900);
  if([0,3,6,8,11,14].includes(s))N0(sc[(s+bar*2)%6]*2,t,sp*2.5,'sine',.06,d)}},
 sp_elfen:{bpm:46,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4,r=[146.8,130.8,174.6,164.8][bar];if(s===0){PAD(r,t,sp*17,.07,d,1400);PAD(r*1.26,t,sp*17,.05,d,1400);PAD(r*1.5,t,sp*17,.05,d,1400);PAD(r*2,t,sp*17,.03,d,1800)}
  if(s===4||s===12)N0(r*4*[1,1.125,1.26,1.5][(s/4+bar)%4],t,sp*5,'sine',.03,d)}},
 sp_kristall:{bpm:40,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if(s%4===0){const f=[523.3,587.3,659.3,784][(s/4+bar)%4];N0(f,t,sp*12,'sine',.07,d);N0(f*2.76,t,sp*6,'sine',.02,d)}if(s===0)N0(65.4,t,sp*16,'sine',.15,d)}},
 sp_kosmos:{bpm:58,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if(s%4===0)N0(48,t,.5,'sine',.5,d);if(s===0)PAD([55,49,61.7,58.3][bar],t,sp*17,.08,d,600);if(s%2)N0([880,1046,1318,1567][(i*5)%4],t,sp*.8,'sine',.02,d)}},
 sp_om:{bpm:30,step(i,t,d,sp){const s=i%16;if(s===0){N0(68.3,t,sp*16.5,'sawtooth',.12,d,240);N0(136.6,t,sp*16.5,'sine',.1,d);N0(204.9,t,sp*16.5,'sine',.05,d);PAD(68.3*4,t,sp*16,.03,d,900)}if(s===8)N0(1093,t,sp*7,'sine',.015,d)}},
 // DAS AUGE: Paranoia, Aktenkeller, Neon
 c_paranoia:{bpm:62,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if(s===0){N0(46.2,t,sp*16.5,'sawtooth',.13,d,160+bar*30);N0(49,t,sp*16.5,'sine',.08,d)}if(s===0||s===3)N0(41,t,.25,'sine',.5,d);
  if(s%4===2&&Math.random()<.5)NZ(t,.04,'highpass',6000,.08,d);if(s===12&&bar===3)N0(740,t,sp*3,'triangle',.03,d,1200)}},
 c_akten:{bpm:72,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if(s===0)PAD([55,49,58.3,52][bar],t,sp*17,.06,d,500);if(s===0||s===10)KICK(t,d,.35);
  if(Math.random()<.18)N0(1200+Math.random()*1400,t,.12,'sine',.025,d);if(s%8===4)NZ(t,.5,'lowpass',400,.06,d);if(s===6)N0([220,196,233,208][bar],t,sp*2,'triangle',.04,d,900)}},
 c_neon:{bpm:84,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4,r=[110,98,123.5,92.5][bar];if(s%4===0)KICK(t,d,.55);if(s%4===2)NZ(t,.04,'highpass',8000,.1,d);if(s===0)PAD(r,t,sp*16,.05,d,900);
  if([0,3,6,10,12].includes(s))N0(r*4*[1,1.189,1.498,1.335][(s+bar)%4],t,sp*1.4,'sawtooth',.045,d,2000);if(s%2===0)N0(r/2,t,sp*1.6,'sawtooth',.14,d,260)}},
 c_funk:{bpm:90,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;NZ(t,sp*.95,'bandpass',1800+Math.sin(i*.3)*600,.03,d);if(s===0)N0(60,t,sp*16,'sine',.12,d);
  const mo=[1,0,1,1,0,1,0,0,1,1,1,0,1,0,0,0][(s+bar*3)%16];if(mo)N0(880,t,sp*(s%3?.4:1.2),'sine',.04,d);if(s===8&&bar%2)NZ(t,.8,'bandpass',500,.08,d)}},
 c_lux:{bpm:58,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%8,r=[55,51.9,49,46.2,55,58.3,49,41.2][bar];if(s===0){PAD(r*2,t,sp*17,.09,d,900);PAD(r*2*1.189,t,sp*17,.06,d,1100);PAD(r*3,t,sp*17,.05,d,1400);N0(r,t,sp*16,'sawtooth',.2,d,180)}
  if([0,8].includes(s))TOM(t,s===0?60:75,d,.6);if(s===12&&bar%2)TOM(t,55,d,.5);if(s%4===2)N0(r*8*[1,1.189,1.498,1.888][(s/2+bar)%4|0],t,sp*2.5,'sine',.035,d);if(bar===7&&s>=8)NZ(t,.25,'bandpass',900+s*120,.09,d)}},
 march:{bpm:92,step(i,t,d,sp){const s=i%16,bar=Math.floor(i/16)%4;if([0,3,6,8,10].includes(s))TOM(t,s===0?90:110,d,.7);if(bar%2&&s>=12)NZ(t,.08,'bandpass',2500,.25,d);if(s===0)N0(55,t,sp*16,'sawtooth',.12,d,160);if(s===8&&bar===3)NZ(t,1.2,'bandpass',600,.12,d)}}};
let hb=null;
// Herzschlag ab großer Gefahr: je bedrohlicher, desto schneller (1.2)
function heartbeat(d){const want=d>.78;if(!want){if(hb){clearTimeout(hb);hb=null}return}if(hb)return;
 const beat=()=>{if(!ok()||!amb||amb.d<=.78){hb=null;return}tone(70,45,.12,'sine',.35);tone(70,45,.12,'sine',.25,.22);hb=setTimeout(beat,Math.round(1700-(amb.d-.78)*2600))};beat()}
function stopMus(){if(mus){clearInterval(mus.timer);const g=mus.g;try{g.gain.setTargetAtTime(.0001,T(),.25)}catch(e){}setTimeout(()=>{try{g.disconnect()}catch(e){}},1600);mus=null}}
function music(id){musId=id;if(!ac){want=id;return}stopMus();if(amb)amb.on=id==='drone';if(amb)S.ambient(amb.d==null?.3:amb.d);
 const tr=TRACKS[id];if(!tr)return;const g=ac.createGain();g.gain.value=.0001;g.connect(master);g.gain.setTargetAtTime(.5,T(),.8);const sp=60/tr.bpm/4;let i=0,nx=T()+.1;
 mus={id,g,timer:setInterval(()=>{if(!ac||ac.state!=='running')return;while(nx<T()+.35){try{tr.step(i,nx,g,sp)}catch(e){}i++;nx+=sp}},90)}}
const S={
 init,boom,siren,
 tap:()=>tone(880,660,.06,'square',.08),
 pick:()=>tone(300,520,.08,'triangle',.18),
 snap:()=>{tone(180,60,.16,'sine',.5);tone(1200,1200,.03,'square',.05)},
 stamp:()=>{tone(120,40,.2,'sine',.7);nz(.15,'lowpass',2000,200,.35)},
 coin:()=>[660,880,1320].forEach((f,k)=>tone(f,f,.12,'triangle',.18,k*.08)),
 build:()=>{for(let k=0;k<6;k++){nz(.06,'bandpass',3000,2500,.25,k*.11,6);tone(1400,900,.05,'square',.05,k*.11)}},
 alarm:()=>[0,1,2].forEach(k=>tone(980,980,.16,'square',.12,k*.26)),
 whoosh:(d=1)=>nz(d,'bandpass',200,4000,.45,0,1.5),
 zap:()=>{tone(1800,120,.35,'sawtooth',.14);nz(.3,'highpass',5000,2000,.3)},
 beam:(d=1.4)=>{if(!ok())return;const st=T();[110,166,221].forEach(fq=>{const o=ac.createOscillator(),g=ac.createGain(),tr=ac.createOscillator(),tg=ac.createGain();o.type='sawtooth';o.frequency.setValueAtTime(fq,st);o.frequency.linearRampToValueAtTime(fq*1.5,st+d);tr.frequency.value=18;tg.gain.value=.04;tr.connect(tg).connect(g.gain);env(g,st,.15,.07,d);o.connect(g).connect(master);o.start(st);tr.start(st);o.stop(st+d+.2);tr.stop(st+d+.2)});nz(d,'highpass',2000,6000,.12)},
 laser:()=>{tone(1400,250,.5,'sine',.2);tone(1405,255,.5,'sine',.15,.02)},
 gas:(d=1.6)=>nz(d,'highpass',4000,2500,.3),
 fire:(d=1.6)=>{nz(d,'lowpass',900,300,.3);for(let k=0;k<14;k++)nz(.03,'highpass',3000,3000,.3,Math.random()*d)},
 water:(d=1.6)=>{nz(d,'lowpass',500,250,.5);nz(d,'bandpass',900,400,.15,.2,3)},
 static:(d=1)=>{for(let k=0;k<10;k++)nz(.06+Math.random()*.06,'bandpass',1500+Math.random()*2000,1500,.35,k*d/10,2)},
 glitch:()=>{for(let k=0;k<9;k++)tone(200+Math.random()*1800,100+Math.random()*900,.05,'square',.1,k*.07)},
 rumble:(d=2)=>nz(d,'lowpass',160,60,.7),
 heart:()=>{tone(70,45,.12,'sine',.6);tone(70,45,.12,'sine',.45,.22)},
 type:()=>tone(1200+Math.random()*300,1000,.02,'square',.04),
 crumble:()=>{for(let k=0;k<8;k++)nz(.12,'lowpass',800,200,.35,k*.07)},
 get on(){return on},
 music,get track(){return musId},style(id){sty=STY[id]||{}},
 preview(id){if(!ok())return;const prev=sty;sty=STY[id]||{};S.snap();setTimeout(()=>S.stamp(),250);setTimeout(()=>S.boom(.7),600);setTimeout(()=>S.coin(),1500);setTimeout(()=>{sty=prev},2200)},
 get ready(){return !!ac&&ac.state==='running'},
 toggle(){on=!on;try{localStorage.setItem('dk_snd',on?'1':'0')}catch(e){}if(master)master.gain.setTargetAtTime(on?.8:0,T(),.05);return on},
 ambient(d){if(!ac)return;if(!amb){const o1=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain(),l=ac.createOscillator(),lg=ac.createGain();
   o1.type='sawtooth';o2.type='sawtooth';o1.frequency.value=55;o2.frequency.value=55.6;f.type='lowpass';f.frequency.value=160;l.frequency.value=.15;lg.gain.value=60;l.connect(lg).connect(f.frequency);g.gain.value=0;
   o1.connect(f);o2.connect(f);f.connect(g).connect(master);o1.start();o2.start();l.start();amb={g,f,o2}}
  amb.d=d;heartbeat(d);
  // Lage-Klang: auch unter anderer Musik ein leises, dunkles Brummen, sobald es gefährlich wird (1.2)
  if(musId!=='drone'){const v=d>.5?(d-.5)*.08:0;amb.g.gain.setTargetAtTime(v,T(),1);amb.f.frequency.setTargetAtTime(100+d*140,T(),1);amb.o2.frequency.setTargetAtTime(55.6+d*2,T(),1);return}amb.g.gain.setTargetAtTime(.03+d*.07,T(),1);amb.f.frequency.setTargetAtTime(120+d*260,T(),1);amb.o2.frequency.setTargetAtTime(55.6+d*2,T(),1)}
};
return S})();
