/* Endzeit – Szenen-Illustrationen (SVG, 400x240) */
(function(){
const R=seed=>{let s=(seed*9301+49297)%233280||7;return()=>(s=(s*9301+49297)%233280)/233280};
const f=n=>(+n).toFixed(1);
const st=(o,c,a)=>`<stop offset="${o}" stop-color="${c}"${a!=null?` stop-opacity="${a}"`:''}/>`;
const lin=(id,s,x2=0,y2=1)=>`<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s.map(a=>st(...a)).join('')}</linearGradient>`;
const rad=(id,s,cx=.5,cy=.5,r=.5)=>`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${s.map(a=>st(...a)).join('')}</radialGradient>`;
const blur=(id,d)=>`<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${d}"/></filter>`;
const S=(u,sky,defs,body,vig=.8)=>`<svg viewBox="0 0 400 240" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><defs>${lin(u+'s',sky)}${rad(u+'v',[[0,'#000',0],[.62,'#000',0],[1,'#000',vig]])}${defs}</defs><rect width="400" height="240" fill="url(#${u}s)"/>${body}<rect width="400" height="240" fill="url(#${u}v)"/></svg>`;
const stars=(r,n,maxY,o=.8)=>{let s='';for(let k=0;k<n;k++)s+=`<circle cx="${f(r()*400)}" cy="${f(r()*maxY)}" r="${f(.3+r()*1.1)}" fill="#fff" opacity="${(o*(.3+r()*.7)).toFixed(2)}"/>`;return s};
const city=(r,y,col,o={})=>{const{hmin=20,hmax=80,wmin=14,wmax=34,lit=0,lc='#ffcf6b',x0=-10,x1=410}=o;let s='',x=x0;
 while(x<x1){const w=wmin+r()*(wmax-wmin),h=hmin+r()*(hmax-hmin);s+=`<rect x="${f(x)}" y="${f(y-h)}" width="${f(w)}" height="${f(h+80)}" fill="${col}"/>`;
  if(r()<.25)s+=`<rect x="${f(x+w/2-1)}" y="${f(y-h-12)}" width="2" height="12" fill="${col}"/>`;
  if(lit)for(let wy=y-h+5;wy<y-4;wy+=7)for(let wx=x+3;wx<x+w-4;wx+=6)if(r()<lit)s+=`<rect x="${f(wx)}" y="${f(wy)}" width="3" height="3.5" fill="${lc}" opacity="${(.45+r()*.55).toFixed(2)}"/>`;
  x+=w+r()*3}return s};
const ruins=(r,y,col,hmin=15,hmax=60)=>{let s='',x=-10;while(x<410){const w=16+r()*30,h=hmin+r()*(hmax-hmin),a=h*(.5+r()*.5),b=h*(.4+r()*.6);
 s+=`<polygon points="${f(x)},${y+80} ${f(x)},${f(y-a)} ${f(x+w*.3)},${f(y-h)} ${f(x+w*.5)},${f(y-b*.8)} ${f(x+w*.7)},${f(y-h*.9)} ${f(x+w)},${f(y-b)} ${f(x+w)},${y+80}" fill="${col}"/>`;x+=w}return s};
const hill=(r,y,amp,col,n=5)=>{let d=`M-10 250 L-10 ${y}`;const step=420/n;for(let k=0;k<n;k++){const x=-10+step*(k+1);d+=` Q${f(x-step/2)} ${f(y-amp*(r()*1.6-.3))} ${f(x)} ${f(y+(r()-.5)*amp*.5)}`}return `<path d="${d} L410 250Z" fill="${col}"/>`};
const cloud=(x,y,s,c,o=1)=>`<g fill="${c}" opacity="${o}">${[[0,0,1],[-.9,.2,.7],[.9,.25,.75],[-.4,-.45,.75],[.45,-.4,.7],[1.6,.4,.5],[-1.6,.45,.5]].map(([dx,dy,rr])=>`<circle cx="${f(x+dx*s)}" cy="${f(y+dy*s)}" r="${f(rr*s)}"/>`).join('')}</g>`;
const smoke=(r,x,y,h,c,o=.7)=>{let s='';for(let k=0;k<12;k++){const t=k/11;s+=`<circle cx="${f(x+Math.sin(k*.9)*8*t+t*h*.25)}" cy="${f(y-t*h)}" r="${f(6+t*h*.22)}" fill="${c}" opacity="${(o*(1-t*.6)).toFixed(2)}"/>`}return s};
const flame=(x,y,s,o=1)=>`<g opacity="${o}"><path d="M${f(x)} ${f(y)} Q${f(x-s*.85)} ${f(y-s*.7)} ${f(x+s*.1)} ${f(y-s*2.1)} Q${f(x+s*.9)} ${f(y-s*.7)} ${f(x)} ${f(y)}Z" fill="#ff4d12"/><path d="M${f(x)} ${f(y)} Q${f(x-s*.45)} ${f(y-s*.4)} ${f(x+s*.05)} ${f(y-s*1.2)} Q${f(x+s*.5)} ${f(y-s*.4)} ${f(x)} ${f(y)}Z" fill="#ffd23f"/></g>`;
const fire=(r,x0,x1,y,s)=>{let o='';for(let x=x0;x<x1;x+=s*.7)o+=flame(x+r()*4,y,s*(.6+r()*.8),.85+r()*.15);return o};
const fig=(x,y,s,c)=>`<g fill="${c}"><circle cx="${f(x)}" cy="${f(y-s*1.72)}" r="${f(s*.2)}"/><rect x="${f(x-s*.24)}" y="${f(y-s*1.48)}" width="${f(s*.48)}" height="${f(s*.78)}" rx="${f(s*.12)}"/><rect x="${f(x-s*.2)}" y="${f(y-s*.78)}" width="${f(s*.15)}" height="${f(s*.78)}"/><rect x="${f(x+s*.05)}" y="${f(y-s*.78)}" width="${f(s*.15)}" height="${f(s*.78)}"/></g>`;
const embers=(r,n,y0,y1,c='#ffb347')=>{let s='';for(let k=0;k<n;k++)s+=`<circle cx="${f(r()*400)}" cy="${f(y0+r()*(y1-y0))}" r="${f(.6+r()*1.6)}" fill="${c}" opacity="${(.4+r()*.6).toFixed(2)}"/>`;return s};
const earth=(u,cx,cy,rr,o={})=>{const{night=0,burn=0}=o;
 const d=rad(u+'eo',[[0,'#3d9bd6'],[.7,'#1d5f9a'],[1,'#0b2a4a']],.35,.35,.75)+rad(u+'ea',[[.8,'#7fd0ff',0],[.92,'#7fd0ff',.55],[1,'#7fd0ff',0]])+lin(u+'en',[[0,'#000',0],[.5,'#000',0],[.62,'#000',.8],[1,'#000',.9]],1,0)+`<clipPath id="${u}ec"><circle cx="${cx}" cy="${cy}" r="${rr}"/></clipPath>`;
 const cont=[[-.5,-.35,.38,.22,-20],[-.25,.15,.22,.38,15],[.35,-.25,.32,.2,10],[.45,.25,.2,.28,-10],[-.05,-.62,.25,.1,0],[.1,.65,.35,.1,0]].map(([dx,dy,a,b,rt])=>`<ellipse cx="${f(cx+dx*rr)}" cy="${f(cy+dy*rr)}" rx="${f(a*rr)}" ry="${f(b*rr)}" transform="rotate(${rt} ${f(cx+dx*rr)} ${f(cy+dy*rr)})" fill="${burn?'#8a4a1c':'#4e9a52'}"/>`).join('');
 return{d,b:`<circle cx="${cx}" cy="${cy}" r="${f(rr*1.09)}" fill="url(#${u}ea)"/><g clip-path="url(#${u}ec)"><circle cx="${cx}" cy="${cy}" r="${rr}" fill="url(#${u}eo)"/>${cont}${cloud(cx-rr*.2,cy-rr*.1,rr*.12,'#fff',.35)}${cloud(cx+rr*.3,cy+rr*.4,rr*.1,'#fff',.3)}${night?`<rect x="${cx-rr}" y="${cy-rr}" width="${rr*2}" height="${rr*2}" fill="url(#${u}en)"/>`:''}</g>`}};
const tree=(x,y,s,c)=>`<g fill="none" stroke="${c}" stroke-linecap="round"><path d="M${x} ${y} L${x} ${f(y-s)}" stroke-width="${f(s*.08)}"/><path d="M${x} ${f(y-s*.55)} L${f(x-s*.3)} ${f(y-s*.85)} M${x} ${f(y-s*.7)} L${f(x+s*.32)} ${f(y-s*1.02)} M${f(x-s*.15)} ${f(y-s*.7)} L${f(x-s*.22)} ${f(y-s*1.05)} M${f(x+s*.16)} ${f(y-s*.88)} L${f(x+s*.1)} ${f(y-s*1.15)}" stroke-width="${f(s*.04)}"/></g>`;
const pine=(x,y,s,c)=>`<path d="M${x} ${f(y-s)} L${f(x-s*.28)} ${f(y-s*.35)} L${f(x-s*.12)} ${f(y-s*.38)} L${f(x-s*.34)} ${y} L${f(x+s*.34)} ${y} L${f(x+s*.12)} ${f(y-s*.38)} L${f(x+s*.28)} ${f(y-s*.35)}Z" fill="${c}"/>`;
const virus=(u,cx,cy,rr,c1,c2,n=16)=>{let s=`<circle cx="${cx}" cy="${cy}" r="${f(rr*1.5)}" fill="url(#${u}vg)"/>`;for(let k=0;k<n;k++){const a=k/n*6.283,x1=cx+Math.cos(a)*rr*.9,y1=cy+Math.sin(a)*rr*.9,x2=cx+Math.cos(a)*rr*1.3,y2=cy+Math.sin(a)*rr*1.3;s+=`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" stroke="${c2}" stroke-width="${f(rr*.07)}"/><circle cx="${f(x2)}" cy="${f(y2)}" r="${f(rr*.1)}" fill="${c2}"/>`}
 s+=`<circle cx="${cx}" cy="${cy}" r="${rr}" fill="url(#${u}vb)"/>`;for(let k=0;k<7;k++){const a=k*2.1,d=rr*(.3+(k%3)*.18);s+=`<circle cx="${f(cx+Math.cos(a)*d)}" cy="${f(cy+Math.sin(a)*d)}" r="${f(rr*.12)}" fill="${c1}" opacity=".5"/>`}
 return{d:rad(u+'vb',[[0,c2],[.6,c1],[1,'#0a1a10']],.35,.35,.7)+rad(u+'vg',[[0,c2,.45],[1,c2,0]]),b:s}};
const label=(x,y,t,c,sz=12,w=700)=>`<text x="${x}" y="${y}" fill="${c}" font-family="Barlow,Arial,sans-serif" font-weight="${w}" font-size="${sz}" text-anchor="middle">${t}</text>`;
const phone=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w*.12}" fill="#0c0c10" stroke="#3a3a44" stroke-width="3"/><rect x="${x+w*.38}" y="${y+5}" width="${w*.24}" height="4" rx="2" fill="#2a2a33"/>`;
const sat=(x,y,s,c='#c9ced6')=>`<g><rect x="${f(x-s*.3)}" y="${f(y-s*.3)}" width="${f(s*.6)}" height="${f(s*.6)}" fill="${c}"/><rect x="${f(x-s*1.5)}" y="${f(y-s*.18)}" width="${f(s*1.05)}" height="${f(s*.36)}" fill="#2f5fa8"/><rect x="${f(x+s*.45)}" y="${f(y-s*.18)}" width="${f(s*1.05)}" height="${f(s*.36)}" fill="#2f5fa8"/></g>`;

const ART={
atom:u=>{const r=R(11),cap=[];for(let k=0;k<26;k++){const a=k/26*6.283,rx=58+r()*16,ry=26+r()*10;cap.push(`<circle cx="${f(200+Math.cos(a)*rx*.8)}" cy="${f(78+Math.sin(a)*ry*.7)}" r="${f(20+r()*16)}" fill="url(#${u}c)"/>`)}
 return S(u,[[0,'#1a0604'],[.4,'#6e1f0a'],[.72,'#d4561a'],[1,'#ffb347']],rad(u+'g',[[0,'#fff6d0'],[.25,'#ffbe5c',.95],[1,'#ff5a1a',0]])+lin(u+'c',[[0,'#3e3333'],[.55,'#a5532c'],[1,'#ffd28a']])+lin(u+'t',[[0,'#ffd28a'],[.5,'#e07a34'],[1,'#5a2410']],1,0)+blur(u+'b',8),
 `${stars(r,18,70,.4)}<circle cx="200" cy="205" r="170" fill="url(#${u}g)"/><g filter="url(#${u}b)" opacity=".8"><ellipse cx="200" cy="80" rx="88" ry="42" fill="#ff8a3c"/></g>
 <path d="M184 210 C188 170 180 140 188 100 L212 100 C220 140 212 170 216 210Z" fill="url(#${u}t)"/>${smoke(r,192,178,60,'#c9773e',.35)}
 <ellipse cx="200" cy="138" rx="46" ry="9" fill="none" stroke="#ffe7bf" stroke-width="4" opacity=".55"/>${cap.join('')}<ellipse cx="200" cy="96" rx="62" ry="14" fill="#ffd28a" opacity=".55"/>
 ${city(r,214,'#1c0d0a',{hmin:8,hmax:34,lit:.15,lc:'#ffb347'})}${hill(r,224,10,'#0b0504')}${fig(70,228,9,'#000')}${fig(84,228,7,'#000')}${embers(r,30,120,230)}`)},
klima:u=>{const r=R(21);let cracks='';for(let k=0;k<26;k++){const x=r()*400,y=185+r()*55;cracks+=`<path d="M${f(x)} ${f(y)} l${f((r()-.5)*40)} ${f(r()*14)} l${f((r()-.5)*30)} ${f(r()*12)}" stroke="#4a2410" stroke-width="${f(1+r()*1.5)}" fill="none"/>`}
 return S(u,[[0,'#3a0d05'],[.45,'#b8340f'],[.8,'#f08a2a'],[1,'#ffcf7a']],rad(u+'g',[[0,'#fffbe0'],[.35,'#ffd166'],[1,'#ff7a1a',0]])+lin(u+'gr',[[0,'#c06a2c'],[1,'#5e2a10']]),
 `<circle cx="300" cy="105" r="120" fill="url(#${u}g)"/><circle cx="300" cy="105" r="42" fill="#fff4c2"/>${[0,1,2,3].map(k=>`<path d="M0 ${150+k*9} Q100 ${144+k*9} 200 ${150+k*9} T400 ${150+k*9}" stroke="#ffd9a0" stroke-width="1.4" fill="none" opacity="${.35-k*.07}"/>`).join('')}
 ${smoke(r,40,175,110,'#5a2a18',.45)}${smoke(r,70,178,90,'#7a3a20',.35)}${fire(r,10,90,182,11)}
 <path d="M0 180 Q200 168 400 182 L400 240 L0 240Z" fill="url(#${u}gr)"/>${cracks}${tree(110,196,80,'#24100a')}${tree(330,190,48,'#2e140b')}
 <g fill="#e8d9c0"><path d="M226 204 q8 -6 16 0 l-2 6 h-12z"/><circle cx="230" cy="203" r="1.6" fill="#24100a"/><circle cx="238" cy="203" r="1.6" fill="#24100a"/></g>`)},
ki:u=>{const r=R(31);let tr='';for(let k=0;k<22;k++){const a=Math.PI*(.05+.9*k/21),x2=200+Math.cos(a)*230,y2=80+Math.sin(a)*190;tr+=`<path d="M${f(200+Math.cos(a)*48)} ${f(80+Math.sin(a)*48)} L${f(200+Math.cos(a)*110)} ${f(80+Math.sin(a)*110)} L${f(x2)} ${f(y2)}" stroke="#ff3b3b" stroke-width="1.2" fill="none" opacity=".55"/><circle cx="${f(200+Math.cos(a)*110)}" cy="${f(80+Math.sin(a)*110)}" r="2" fill="#ff6b6b"/>`}
 return S(u,[[0,'#06070d'],[.6,'#140a14'],[1,'#2a0a12']],rad(u+'i',[[0,'#fff0e0'],[.15,'#ff6b3b'],[.45,'#d0101a'],[.8,'#4a0208'],[1,'#120004']])+rad(u+'h',[[0,'#ff2b2b',.55],[1,'#ff2b2b',0]])+blur(u+'b',4),
 `${stars(r,40,140,.6)}<circle cx="200" cy="80" r="150" fill="url(#${u}h)"/>${tr}
 ${[66,58,50].map((rr,k)=>`<circle cx="200" cy="80" r="${rr}" fill="none" stroke="#ff4a4a" stroke-width="${k?1:2.5}" stroke-dasharray="${k?'3 5':'26 6'}" opacity=".8"/>`).join('')}
 <circle cx="200" cy="80" r="44" fill="url(#${u}i)"/><ellipse cx="200" cy="80" rx="10" ry="30" fill="#0a0002"/><circle cx="188" cy="64" r="7" fill="#fff" opacity=".7"/>
 <path d="M200 124 L120 240 L280 240Z" fill="#ff2b2b" opacity=".12"/>${city(r,232,'#07070b',{hmin:20,hmax:90,lit:.3,lc:'#ff4d4d'})}`)},
jobs:u=>{const r=R(41);let q='';for(let k=0;k<11;k++)q+=fig(30+k*17,228,12+r()*3,'#1a1d24');
 let win='';for(let row=0;row<6;row++)for(let col=0;col<5;col++){const x=226+col*30,y=40+row*26;win+=`<rect x="${x}" y="${y}" width="24" height="18" fill="#9ff3ff" opacity=".85"/>`;if(r()<.75)win+=`<g fill="#0e2a33"><rect x="${x+8}" y="${y+5}" width="8" height="7" rx="2"/><rect x="${x+6}" y="${y+12}" width="12" height="6" rx="1"/></g><circle cx="${x+10.5}" cy="${y+8.5}" r="1" fill="#ff3b3b"/><circle cx="${x+13.5}" cy="${y+8.5}" r="1" fill="#ff3b3b"/>`}
 return S(u,[[0,'#0d1018'],[.55,'#2a2030'],[1,'#5a3a3a']],lin(u+'b',[[0,'#1f2a36'],[1,'#0e131a']]),
 `${city(r,200,'#141822',{hmin:30,hmax:110,lit:.1,lc:'#556'})}<rect x="216" y="26" width="164" height="200" fill="url(#${u}b)"/>${win}<rect x="216" y="20" width="164" height="8" fill="#2a3a48"/>
 <rect x="0" y="226" width="400" height="14" fill="#0a0c10"/>${q}${[48,99,150].map(x=>`<rect x="${x-7}" y="212" width="14" height="10" fill="#8a6a4a"/>`).join('')}
 <g transform="rotate(-6 110 70)"><rect x="40" y="52" width="140" height="34" fill="#c8102e"/>${label(110,75,'ENTLASSEN',"#fff",18,800)}</g>`)},
pandemie:u=>{const r=R(51),v=virus(u,215,78,46,'#2f7a3c','#9be36b');
 return S(u,[[0,'#07120c'],[.6,'#0f2a1a'],[1,'#3a5a2a']],v.d+rad(u+'f',[[0,'#9be36b',.35],[1,'#9be36b',0]]),
 `${stars(r,20,90,.3)}${v.b}${city(r,206,'#08100b',{hmin:30,hmax:100,lit:.05,lc:'#bfffb0'})}<rect x="0" y="150" width="400" height="90" fill="url(#${u}f)"/>
 <rect x="40" y="130" width="34" height="34" rx="4" fill="#fff"/><rect x="53" y="136" width="8" height="22" fill="#e0102a"/><rect x="46" y="143" width="22" height="8" fill="#e0102a"/>
 <rect x="0" y="210" width="400" height="30" fill="#050a07"/><g><rect x="250" y="196" width="70" height="22" rx="4" fill="#e8e8e8"/><rect x="300" y="186" width="20" height="14" fill="#e8e8e8"/><circle cx="262" cy="219" r="6" fill="#111"/><circle cx="306" cy="219" r="6" fill="#111"/><rect x="270" y="181" width="10" height="5" fill="#3b7bff"/><rect x="282" y="181" width="10" height="5" fill="#ff2b2b"/></g>
 <circle cx="286" cy="183" r="30" fill="#3b7bff" opacity=".18"/>${fig(120,222,12,'#0a120c')}${fig(150,222,11,'#0a120c')}`)},
bio:u=>{const r=R(61);let dna='';for(let k=0;k<16;k++){const y=20+k*12,a=k*.55,x1=70+Math.sin(a)*24,x2=70-Math.sin(a)*24;dna+=`<line x1="${f(x1)}" y1="${y}" x2="${f(x2)}" y2="${y}" stroke="#3a6a7a" stroke-width="2"/><circle cx="${f(x1)}" cy="${y}" r="4" fill="#5fe0ff"/><circle cx="${f(x2)}" cy="${y}" r="4" fill="#ff3b6b"/>`}
 const hz=(cx,cy)=>{let s='';for(let k=0;k<3;k++){const a=k*2.094-1.571;s+=`<circle cx="${f(cx+Math.cos(a)*22)}" cy="${f(cy+Math.sin(a)*22)}" r="24" fill="none" stroke="#ffd23f" stroke-width="9"/>`}return s+`<circle cx="${cx}" cy="${cy}" r="30" fill="none" stroke="#ffd23f" stroke-width="5"/><circle cx="${cx}" cy="${cy}" r="9" fill="#130d06"/>`};
 return S(u,[[0,'#0a0a0e'],[.6,'#161018'],[1,'#26101a']],rad(u+'h',[[0,'#ffd23f',.4],[1,'#ffd23f',0]])+rad(u+'w',[[0,'#ff2b2b',.5],[1,'#ff2b2b',0]],.5,0,.9),
 `<rect width="400" height="240" fill="url(#${u}w)"/><rect x="0" y="0" width="400" height="12" fill="#2a2a30"/>${dna}<circle cx="235" cy="100" r="80" fill="url(#${u}h)"/>${hz(235,100)}
 <rect x="0" y="196" width="400" height="44" fill="#1c1c22"/><rect x="0" y="194" width="400" height="4" fill="#3a3a44"/>
 <g><path d="M320 120 h20 v30 l18 44 h-56 l18 -44z" fill="#9ff3ff" opacity=".25" stroke="#cfe" stroke-width="2"/><path d="M308 176 h44 l6 18 h-56z" fill="#ff3b6b" opacity=".9"/></g>
 <ellipse cx="160" cy="196" rx="34" ry="8" fill="#9ff3ff" opacity=".2" stroke="#cfe" stroke-width="2"/>${[0,1,2,3,4,5].map(k=>`<circle cx="${f(146+r()*28)}" cy="${f(193+r()*6)}" r="2" fill="#ff3b6b"/>`).join('')}`)},
crash:u=>{const r=R(71);let pts=[],y=40;for(let k=0;k<=20;k++){y+= (k<8?(r()-.45)*14:(r()*.2+.4)*12);pts.push(`${f(30+k*17)},${f(Math.min(200,y))}`)}
 let tick='';for(let k=0;k<6;k++)tick+=`<text x="${f(60+k*60)}" y="20" fill="#ff3b3b" font-family="monospace" font-size="11">▼${(2+r()*18).toFixed(1)}%</text>`;
 let paper='';for(let k=0;k<12;k++)paper+=`<rect x="${f(r()*400)}" y="${f(80+r()*140)}" width="10" height="13" fill="#e8e4da" opacity=".8" transform="rotate(${f(r()*90-45)} ${f(r()*400)} ${f(r()*240)})"/>`;
 return S(u,[[0,'#0a0608'],[1,'#2a0a0e']],lin(u+'a',[[0,'#ff2b2b',.5],[1,'#ff2b2b',0]]),
 `<rect x="0" y="0" width="400" height="28" fill="#140608"/>${tick}${[60,100,140,180].map(y=>`<line x1="20" y1="${y}" x2="390" y2="${y}" stroke="#2a1a1e"/>`).join('')}
 <polygon points="30,210 ${pts.join(' ')} 370,210" fill="url(#${u}a)"/><polyline points="${pts.join(' ')}" fill="none" stroke="#ff2b2b" stroke-width="4" stroke-linejoin="round"/>
 <g fill="#050304"><circle cx="300" cy="150" r="13"/><path d="M282 240 q2 -60 18 -76 q16 16 18 76z"/><path d="M290 158 q-14 -20 -6 -26 M310 158 q14 -20 6 -26" stroke="#050304" stroke-width="7" fill="none"/></g>${paper}`)},
wasser:u=>{const r=R(81);let cr='';for(let k=0;k<40;k++){const x=r()*400,y=160+r()*80;cr+=`<path d="M${f(x)} ${f(y)} l${f(10+r()*16)} ${f((r()-.5)*6)} l${f(r()*8)} ${f(8+r()*8)}" stroke="#6a4a2a" stroke-width="1.4" fill="none"/>`}
 return S(u,[[0,'#5a2a10'],[.5,'#c46a2a'],[1,'#f0c080']],rad(u+'g',[[0,'#fff6d0'],[1,'#ffb347',0]])+lin(u+'l',[[0,'#d8a868'],[1,'#8a6038']]),
 `<circle cx="80" cy="60" r="70" fill="url(#${u}g)"/><circle cx="80" cy="60" r="24" fill="#fff4c8"/>
 <path d="M220 130 L400 112 L400 160 L220 160Z" fill="#7a5a3a"/><rect x="250" y="118" width="120" height="28" fill="#9a9086"/><rect x="250" y="118" width="120" height="4" fill="#bab0a6"/><path d="M262 146 v-20 M286 146 v-20 M310 146 v-20 M334 146 v-20 M358 146 v-20" stroke="#7a726a" stroke-width="2"/>
 <path d="M0 150 Q200 140 400 152 L400 240 L0 240Z" fill="url(#${u}l)"/>${cr}<path d="M0 150 Q200 140 400 152" stroke="#e0c08a" stroke-width="2" fill="none" opacity=".5"/>
 <g transform="rotate(-12 150 190)"><path d="M100 186 h100 l-14 20 h-72z" fill="#5a3a24"/><rect x="146" y="150" width="3" height="38" fill="#3a2414"/><path d="M149 152 l28 26 h-28z" fill="#d8d0c0"/></g>
 <path d="M330 168 C344 186 350 196 350 202 a20 20 0 0 1 -40 0 c0 -6 6 -16 20 -34z" fill="#5fc4ff"/><path d="M330 178 l-4 12 l8 6 l-6 12" stroke="#2a1a0e" stroke-width="2.2" fill="none"/>`)},
food:u=>{const r=R(91);let sh='';for(let s=0;s<4;s++){const y=46+s*44;sh+=`<rect x="20" y="${y+30}" width="360" height="6" fill="#8a8f98"/>`;for(let k=0;k<14;k++)if(r()<.12)sh+=`<rect x="${f(30+k*25)}" y="${y+12}" width="14" height="18" rx="2" fill="${['#c8102e','#ffd23f','#3b7bff'][k%3]}"/>`}
 return S(u,[[0,'#d8dde3'],[1,'#9aa2ad']],lin(u+'f',[[0,'#000',0],[1,'#000',.55]]),
 `<rect x="0" y="0" width="400" height="22" fill="#eef2f5"/>${[60,160,260,360].map(x=>`<rect x="${x-30}" y="6" width="60" height="6" rx="3" fill="#fff"/>`).join('')}<rect x="10" y="30" width="380" height="200" fill="#c4cad2"/>${sh}
 <rect x="0" y="222" width="400" height="18" fill="#7a808a"/><rect x="0" y="0" width="400" height="240" fill="url(#${u}f)"/>
 <g transform="rotate(-4 200 120)"><rect x="120" y="98" width="160" height="40" fill="#ffd23f"/><rect x="120" y="98" width="160" height="40" fill="none" stroke="#111" stroke-width="3"/>${label(200,125,'AUSVERKAUFT','#111',20,800)}</g>
 <g><path d="M300 200 h56 l-6 26 h-44z" fill="none" stroke="#3a3f48" stroke-width="3"/><circle cx="310" cy="232" r="4" fill="#3a3f48"/><circle cx="346" cy="232" r="4" fill="#3a3f48"/></g>${fig(90,234,26,'#2a2e36')}`)},
demo:u=>{const r=R(101);let crowd='';for(let k=0;k<26;k++)crowd+=fig(8+k*15.5,240,10+r()*6,'#0c0806');let fl='';for(let k=0;k<5;k++){const x=30+k*80+r()*20;fl+=`<line x1="${f(x)}" y1="225" x2="${f(x)}" y2="180" stroke="#0c0806" stroke-width="2"/><path d="M${f(x)} 180 q12 4 24 0 v14 q-12 4 -24 0z" fill="${['#c8102e','#e8e8e8','#3b5bd0'][k%3]}"/>`}
 return S(u,[[0,'#1a0a08'],[.5,'#6a1e10'],[1,'#d0602a']],lin(u+'b',[[0,'#d9d2c6'],[1,'#8a7f70']]),
 `${smoke(r,280,120,140,'#2a1a16',.55)}${smoke(r,120,130,120,'#3a2218',.45)}
 <path d="M140 100 Q200 30 260 100Z" fill="url(#${u}b)"/><rect x="194" y="34" width="12" height="20" fill="#cfc8bc"/><rect x="130" y="100" width="140" height="10" fill="#e6dfd3"/><path d="M120 110 L200 92 L280 110Z" fill="#d9d2c6"/>
 ${[0,1,2,3,4,5,6].map(k=>`<rect x="${136+k*20}" y="112" width="8" height="58" fill="#cfc8bc"/>`).join('')}<rect x="110" y="170" width="180" height="12" fill="#bdb5a8"/><rect x="90" y="182" width="220" height="10" fill="#a89f92"/>
 ${fire(r,240,290,170,12)}${flame(150,172,14)}${fl}${crowd}`)},
cyber:u=>{const r=R(111);let code='';for(let k=0;k<40;k++)code+=`<text x="${f(r()*400)}" y="${f(r()*130)}" fill="#3bff8a" font-family="monospace" font-size="${f(8+r()*6)}" opacity="${(.15+r()*.35).toFixed(2)}">${r()<.5?'1':'0'}${r()<.5?'1':'0'}${r()<.5?'1':'0'}</text>`;
 const pyl=(x,s)=>`<g stroke="#2a2e36" stroke-width="${f(s*.04)}" fill="none"><path d="M${f(x-s*.25)} 240 L${x} ${f(240-s)} L${f(x+s*.25)} 240 M${f(x-s*.2)} ${f(240-s*.3)} H${f(x+s*.2)} M${f(x-s*.4)} ${f(240-s*.75)} H${f(x+s*.4)} M${f(x-s*.12)} ${f(240-s*.6)} L${f(x+s*.12)} ${f(240-s*.35)}"/></g>`;
 return S(u,[[0,'#040608'],[.6,'#0a1410'],[1,'#10201a']],blur(u+'b',3),
 `${code}${city(r,236,'#05080a',{hmin:30,hmax:110,lit:.22,lc:'#ffd27a',x0:-10,x1:150})}${city(r,236,'#05080a',{hmin:30,hmax:110,x0:150,x1:410})}
 ${pyl(90,150)}${pyl(300,170)}<path d="M90 106 Q195 140 300 82" stroke="#2a2e36" stroke-width="2" fill="none"/><path d="M75 131 Q190 165 280 108" stroke="#2a2e36" stroke-width="2" fill="none"/>
 <g filter="url(#${u}b)"><path d="M196 120 l-12 26 l14 -2 l-10 30 l26 -38 l-14 2 l10 -22z" fill="#7ff0ff"/></g><path d="M196 120 l-12 26 l14 -2 l-10 30 l26 -38 l-14 2 l10 -22z" fill="#e8ffff"/>
 ${[0,1,2,3,4,5,6].map(k=>`<line x1="215" y1="128" x2="${f(215+Math.cos(k)*30)}" y2="${f(128+Math.sin(k)*30)}" stroke="#bff" stroke-width="1.2"/>`).join('')}<rect x="160" y="18" width="80" height="24" fill="#c8102e"/>${label(200,35,'OFFLINE','#fff',14,800)}`)},
sonne:u=>{const r=R(121),e=earth(u,330,150,42,{night:1});let arcs='';for(let k=0;k<6;k++)arcs+=`<path d="M${f(110+k*6)} ${f(70+k*12)} Q${f(220+k*10)} ${f(40+k*20)} ${f(300-k*4)} ${f(120+k*8)}" stroke="${k%2?'#ffb347':'#ff6a1a'}" stroke-width="${f(5-k*.5)}" fill="none" opacity="${(.85-k*.1).toFixed(2)}"/>`;
 return S(u,[[0,'#020208'],[1,'#0a0612']],rad(u+'sn',[[0,'#fffbe0'],[.35,'#ffcf4a'],[.75,'#ff6a1a'],[1,'#ff3a0a']])+rad(u+'sg',[[0,'#ff8a2a',.7],[1,'#ff8a2a',0]])+e.d+blur(u+'b',3),
 `${stars(r,60,240,.7)}<circle cx="40" cy="90" r="170" fill="url(#${u}sg)"/><circle cx="40" cy="90" r="96" fill="url(#${u}sn)"/>${[0,1,2,3,4,5,6,7].map(k=>`<path d="M${f(40+Math.cos(k*.8-1.2)*96)} ${f(90+Math.sin(k*.8-1.2)*96)} q${f(Math.cos(k*.8-1.2)*30)} ${f(Math.sin(k*.8-1.2)*30-10)} ${f(Math.cos(k*.8-1.2)*14)} ${f(Math.sin(k*.8-1.2)*36)}" stroke="#ffb347" stroke-width="3" fill="none"/>`).join('')}
 <g filter="url(#${u}b)">${arcs}</g>${arcs}${e.b}<path d="M300 120 q30 -14 60 0" stroke="#5fff9a" stroke-width="4" fill="none" opacity=".7"/><path d="M302 180 q28 12 56 0" stroke="#c77dff" stroke-width="3" fill="none" opacity=".6"/>
 ${sat(270,60,10)}<g stroke="#ffd23f" stroke-width="1.5">${[0,1,2,3].map(k=>`<line x1="270" y1="60" x2="${f(270+Math.cos(k*1.6)*14)}" y2="${f(60+Math.sin(k*1.6)*14)}"/>`).join('')}</g>`)},
spiegel:u=>{const r=R(131);const bac=(x,y,c,flip)=>`<g transform="translate(${x} ${y}) scale(${flip?-1:1} 1)"><rect x="-26" y="-11" width="52" height="22" rx="11" fill="${c}"/><rect x="-20" y="-5" width="30" height="10" rx="5" fill="#fff" opacity=".25"/>${[0,1,2,3,4].map(k=>`<path d="M${-24+k*12} 10 q-4 10 4 16" stroke="${c}" stroke-width="2" fill="none"/>`).join('')}<path d="M26 0 q16 -8 26 4 q8 10 22 2" stroke="${c}" stroke-width="2.5" fill="none"/></g>`;
 return S(u,[[0,'#060a10'],[1,'#0c141c']],rad(u+'l',[[0,'#1a2a34'],[.9,'#0e1a22'],[1,'#02060a']])+`<clipPath id="${u}c"><circle cx="200" cy="120" r="100"/></clipPath>`,
 `<circle cx="200" cy="120" r="112" fill="#2a3038"/><circle cx="200" cy="120" r="104" fill="#5a646e"/><circle cx="200" cy="120" r="100" fill="url(#${u}l)"/>
 <g clip-path="url(#${u}c)">${[0,1,2,3,4,5,6,7,8].map(k=>`<circle cx="${f(110+r()*180)}" cy="${f(40+r()*160)}" r="${f(2+r()*4)}" fill="#3a5a6a" opacity=".5"/>`).join('')}<line x1="200" y1="10" x2="200" y2="230" stroke="#cfefff" stroke-width="2" stroke-dasharray="6 6"/>
 ${bac(150,100,'#5fe08a',0)}${bac(150,160,'#5fe08a',0)}${bac(250,100,'#ff3b5b',1)}${bac(250,160,'#ff3b5b',1)}</g>
 ${label(70,50,'NORMAL','#5fe08a',13)}${label(330,50,'GESPIEGELT','#ff3b5b',13)}<path d="M90 60 q40 10 60 30" stroke="#5fe08a" stroke-width="1.5" fill="none"/><path d="M310 60 q-40 10 -60 30" stroke="#ff3b5b" stroke-width="1.5" fill="none"/>`)},
resist:u=>{const r=R(141);let col='';for(let k=0;k<60;k++){const a=r()*6.283,d=Math.sqrt(r())*85;col+=`<ellipse cx="${f(200+Math.cos(a)*d)}" cy="${f(130+Math.sin(a)*d*.55)}" rx="${f(4+r()*3)}" ry="2.4" fill="${r()<.7?'#9be36b':'#c8ff8a'}" transform="rotate(${f(r()*180)} ${f(200+Math.cos(a)*d)} ${f(130+Math.sin(a)*d*.55)})" opacity=".9"/>`}
 return S(u,[[0,'#0a0d10'],[1,'#141c18']],rad(u+'d',[[0,'#e8f6ff',.25],[1,'#9ad',.1]]),
 `<ellipse cx="200" cy="138" rx="128" ry="76" fill="#2a3a40"/><ellipse cx="200" cy="130" rx="122" ry="70" fill="url(#${u}d)" stroke="#cfe8f0" stroke-width="3"/>${col}
 <g transform="rotate(-25 170 120)"><rect x="128" y="108" width="40" height="22" rx="11" fill="#f2f2f2"/><rect x="148" y="108" width="20" height="22" rx="0" fill="#e0102a"/><rect x="156" y="108" width="12" height="22" rx="11" fill="#e0102a"/></g>
 <g transform="rotate(30 240 140)"><rect x="220" y="130" width="22" height="22" rx="11" fill="#f2f2f2"/><path d="M242 130 l6 4 l-4 4 l6 4 l-4 4 l6 6 h-10z" fill="#e0102a"/></g>
 <g><path d="M330 40 l34 12 v26 c0 22 -16 36 -34 44 c-18 -8 -34 -22 -34 -44 v-26z" fill="#3b7bff" opacity=".85"/><path d="M330 46 l-6 20 l10 8 l-8 18 l6 14" stroke="#0a0d10" stroke-width="3.5" fill="none"/></g>`)},
geburt:u=>{const r=R(151);
 return S(u,[[0,'#2a2a40'],[.55,'#7a5a6a'],[1,'#d89a7a']],rad(u+'g',[[0,'#ffd8a8',.8],[1,'#ffd8a8',0]]),
 `<circle cx="320" cy="150" r="90" fill="url(#${u}g)"/>${city(r,190,'#3a2e3e',{hmin:20,hmax:60,lit:.06})}<path d="M0 190 Q200 182 400 192 L400 240 L0 240Z" fill="#2a2230"/>
 <g stroke="#14101a" stroke-width="4" fill="none"><path d="M60 214 L90 120 L120 214 M180 214 L150 120 L120 214"/><line x1="86" y1="122" x2="154" y2="122"/></g><g stroke="#14101a" stroke-width="1.5"><line x1="106" y1="124" x2="104" y2="180"/><line x1="128" y1="124" x2="130" y2="180"/></g><rect x="98" y="178" width="38" height="6" fill="#14101a" transform="rotate(8 117 181)"/>
 <path d="M220 214 L250 150 L300 150 L340 214" stroke="#14101a" stroke-width="4" fill="none"/><path d="M250 150 L340 214" stroke="#14101a" stroke-width="5"/>
 <rect x="330" y="196" width="60" height="6" fill="#14101a"/><rect x="334" y="202" width="4" height="12" fill="#14101a"/><rect x="382" y="202" width="4" height="12" fill="#14101a"/>${fig(350,196,13,'#14101a')}${fig(368,196,13,'#14101a')}<line x1="380" y1="196" x2="386" y2="176" stroke="#14101a" stroke-width="2"/>
 <g transform="translate(40 40)"><rect x="0" y="0" width="70" height="40" rx="6" fill="#1a1622" opacity=".8"/><polyline points="8,10 22,14 36,22 50,30 62,36" stroke="#ff6b6b" stroke-width="3" fill="none"/></g>`)},
plastik:u=>{const r=R(161);let bits='';for(let k=0;k<90;k++)bits+=`<rect x="${f(r()*400)}" y="${f(30+r()*210)}" width="${f(1.5+r()*3)}" height="${f(1.5+r()*3)}" fill="${['#ff5a5a','#ffd23f','#c77dff','#5fe0ff','#fff'][k%5]}" opacity="${(.5+r()*.5).toFixed(2)}" transform="rotate(${f(r()*90)} ${f(r()*400)} ${f(r()*240)})"/>`;
 const fish=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-20 0 Q0 -14 20 0 Q0 14 -20 0Z" fill="${c}"/><path d="M18 0 l12 -9 v18z" fill="${c}"/><circle cx="-10" cy="-2" r="2" fill="#061420"/></g>`;
 return S(u,[[0,'#2a8ab0'],[.35,'#105a7a'],[1,'#03182a']],lin(u+'ray',[[0,'#bff',.25],[1,'#bff',0]]),
 `${[0,1,2,3,4].map(k=>`<polygon points="${60+k*80},0 ${90+k*80},0 ${130+k*80},240 ${70+k*80},240" fill="url(#${u}ray)"/>`).join('')}
 <g opacity=".85"><rect x="60" y="60" width="16" height="44" rx="6" fill="#bfe6ff" opacity=".55" transform="rotate(30 68 82)"/><rect x="64" y="52" width="8" height="8" fill="#3b7bff" transform="rotate(30 68 82)"/>
 <path d="M280 50 q20 -10 40 0 l-6 40 q-14 6 -28 0z" fill="#fff" opacity=".35"/><path d="M285 50 q-6 -10 2 -14 M315 50 q6 -10 -2 -14" stroke="#fff" opacity=".35" fill="none" stroke-width="2"/></g>
 ${bits}${fish(170,130,1.6,'#ffb347')}${fish(250,170,1.1,'#ff8a5a')}${fish(110,190,1,'#ffd27a')}<circle cx="153" cy="128" r="1.5" fill="#ff5a5a"/>
 <path d="M0 220 Q100 208 200 222 T400 216 L400 240 L0 240Z" fill="#0a2a30"/>`)},
dead:u=>{const r=R(171);let g='';for(let row=0;row<3;row++)for(let c=0;c<6;c++){const x=14+c*64,y=14+row*62;g+=`<rect x="${x}" y="${y}" width="58" height="56" rx="5" fill="#0d141c" stroke="#1f3a48" stroke-width="1.5"/><circle cx="${x+29}" cy="${y+22}" r="11" fill="#1a2a36" stroke="#5fe0ff" stroke-width="1.5"/><rect x="${x+23}" y="${y+18}" width="4" height="4" fill="#5fe0ff"/><rect x="${x+31}" y="${y+18}" width="4" height="4" fill="#5fe0ff"/><rect x="${x+24}" y="${y+26}" width="10" height="2" fill="#5fe0ff"/><rect x="${x+8}" y="${y+40}" width="42" height="3" rx="1.5" fill="#1f3a48"/><rect x="${x+8}" y="${y+46}" width="${f(16+r()*20)}" height="3" rx="1.5" fill="#1f3a48"/>${r()<.4?`<circle cx="${x+50}" cy="${y+8}" r="5" fill="#ff2b55"/>`:''}`}
 return S(u,[[0,'#04080c'],[1,'#081018']],rad(u+'g',[[0,'#5fe0ff',.35],[1,'#5fe0ff',0]],.5,1,.7),
 `${g}<rect width="400" height="240" fill="url(#${u}g)"/><g fill="#000"><circle cx="200" cy="196" r="24"/><path d="M146 240 q4 -36 54 -40 q50 4 54 40z"/></g><rect x="150" y="98" width="100" height="22" fill="#c8102e"/>${label(200,114,'100 % BOTS?','#fff',13,800)}`)},
brain:u=>{const r=R(181);let spir='';for(let k=0;k<7;k++)spir+=`<circle cx="230" cy="92" r="${8+k*11}" fill="none" stroke="#c77dff" stroke-width="2" stroke-dasharray="${4+k*3} ${3+k}" opacity="${(.85-k*.1).toFixed(2)}"/>`;
 let notif='';for(let k=0;k<5;k++){const x=280+r()*90,y=20+k*38;notif+=`<g><rect x="${f(x)}" y="${f(y)}" width="70" height="22" rx="11" fill="#2a1a3a"/><circle cx="${f(x+11)}" cy="${f(y+11)}" r="6" fill="#ff2b55"/><rect x="${f(x+22)}" y="${f(y+8)}" width="40" height="3" rx="1.5" fill="#8a7aa0"/><rect x="${f(x+22)}" y="${f(y+13)}" width="26" height="3" rx="1.5" fill="#8a7aa0"/></g>`}
 return S(u,[[0,'#05030a'],[1,'#120a1c']],rad(u+'p',[[0,'#c77dff',.7],[1,'#c77dff',0]]),
 `<circle cx="230" cy="92" r="110" fill="url(#${u}p)"/>${spir}${phone(208,60,44,76)}<rect x="212" y="72" width="36" height="56" rx="3" fill="#7a4aff"/><circle cx="230" cy="100" r="10" fill="none" stroke="#fff" stroke-width="2"/><path d="M227 95 l8 5 l-8 5z" fill="#fff"/>
 <g fill="#000"><circle cx="150" cy="128" r="22"/><path d="M100 240 q0 -76 60 -96 q30 8 40 28 l18 10 q-8 6 -20 2 q-10 40 -14 56z"/></g><path d="M168 132 l40 -18" stroke="#c77dff" stroke-width="2" opacity=".6"/>${notif}`)},
eye:u=>{const r=R(191);let cams='';[[40,60],[110,40],[330,50],[370,90],[260,30]].forEach(([x,y],k)=>{cams+=`<g transform="rotate(${k%2?20:-20} ${x} ${y})"><rect x="${x-14}" y="${y-6}" width="28" height="12" rx="2" fill="#2a2e36"/><circle cx="${x+14}" cy="${y}" r="4" fill="#ff2b2b"/></g><line x1="${x}" y1="${y+6}" x2="${x}" y2="240" stroke="#2a2e36" stroke-width="3"/>`});
 let ppl='';for(let k=0;k<8;k++){const x=40+k*45+r()*10;ppl+=fig(x,232,13,'#0c0e12')+`<rect x="${f(x-6)}" y="${f(232-13*1.95)}" width="12" height="12" fill="none" stroke="#5fe0ff" stroke-width="1.2"/>`}
 return S(u,[[0,'#06080c'],[1,'#141a24']],rad(u+'e',[[0,'#ff2b2b',.6],[1,'#ff2b2b',0]])+rad(u+'i',[[0,'#000'],[.35,'#000'],[.4,'#ff4a2a'],[.8,'#7a0a0a'],[1,'#200']]),
 `<circle cx="200" cy="90" r="120" fill="url(#${u}e)"/><path d="M110 90 Q200 20 290 90 Q200 160 110 90Z" fill="#e8e4dc"/><circle cx="200" cy="90" r="36" fill="url(#${u}i)"/><circle cx="188" cy="78" r="6" fill="#fff" opacity=".8"/>
 <path d="M200 126 L60 240 L340 240Z" fill="#ff2b2b" opacity=".08"/>${cams}${ppl}`)},
hitze:u=>{const r=R(201);
 return S(u,[[0,'#ffe8b0'],[.35,'#ffb04a'],[.8,'#e0601a'],[1,'#a0400e']],rad(u+'g',[[0,'#fff'],[.3,'#fffbe8'],[1,'#ffe08a',0]]),
 `<circle cx="200" cy="40" r="140" fill="url(#${u}g)"/>${[0,1,2,3,4,5].map(k=>`<path d="M0 ${130+k*12} Q50 ${125+k*12} 100 ${130+k*12} T200 ${130+k*12} T300 ${130+k*12} T400 ${130+k*12}" stroke="#fff4d0" stroke-width="1.5" fill="none" opacity="${(.4-k*.05).toFixed(2)}"/>`).join('')}
 ${city(r,186,'#7a3a16',{hmin:30,hmax:100,lit:0})}<rect x="0" y="186" width="400" height="54" fill="#5a2a10"/>
 <g><rect x="40" y="40" width="28" height="120" rx="14" fill="#fff" stroke="#3a1a0a" stroke-width="3"/><circle cx="54" cy="166" r="20" fill="#e0102a" stroke="#3a1a0a" stroke-width="3"/><rect x="48" y="52" width="12" height="114" fill="#e0102a"/></g>
 <rect x="80" y="56" width="74" height="34" rx="4" fill="#120804"/>${label(117,81,'52 °C','#ff4d12',22,800)}
 <path d="M250 200 q40 -30 80 0z" fill="#3a1a0a"/>${fig(280,212,12,'#2a1208')}${fig(300,212,11,'#2a1208')}<path d="M262 200 L290 168 L318 200" stroke="#2a1208" stroke-width="2" fill="none"/>`)},
asteroid:u=>{const r=R(211),e=earth(u,200,420,250);let rock='';for(let k=0;k<9;k++)rock+=`<circle cx="${f(248+(r()-.5)*30)}" cy="${f(84+(r()-.5)*24)}" r="${f(3+r()*5)}" fill="#4a3a30"/>`;
 return S(u,[[0,'#02030a'],[1,'#0a0a1a']],e.d+lin(u+'t',[[0,'#fff6c0',0],[.6,'#ff8a2a',.6],[1,'#fff6c0',1]],1,1)+rad(u+'h',[[0,'#ffe0a0',.9],[1,'#ff6a1a',0]])+rad(u+'rk',[[0,'#9a8676'],[1,'#3a2c24']],.35,.35,.7)+blur(u+'b',6),
 `${stars(r,90,170,.9)}${e.b}<g filter="url(#${u}b)"><path d="M400 -20 L250 80" stroke="#ff8a2a" stroke-width="44" stroke-linecap="round" opacity=".55"/></g><path d="M400 -10 L252 82" stroke="url(#${u}t)" stroke-width="18" stroke-linecap="round"/>
 <circle cx="252" cy="84" r="60" fill="url(#${u}h)"/><path d="M226 74 l18 -22 l28 2 l12 22 l-6 26 l-28 8 l-20 -14z" fill="url(#${u}rk)"/>${rock}<path d="M226 74 l18 -22 l28 2 l12 22" stroke="#ffd28a" stroke-width="2.5" fill="none"/>`)},
vulkan:u=>{const r=R(221);let ash='';for(let k=0;k<16;k++){const t=k/15;ash+=`<circle cx="${f(200+(r()-.5)*80*t)}" cy="${f(100-t*120)}" r="${f(20+t*50)}" fill="${['#3a3036','#4a3e44','#2a2228'][k%3]}" opacity=".95"/>`}
 return S(u,[[0,'#0c0606'],[.6,'#3a0e08'],[1,'#8a2a10']],lin(u+'m',[[0,'#3a2622'],[1,'#120a08']])+rad(u+'l',[[0,'#ffe08a'],[.5,'#ff5a1a'],[1,'#ff2a0a',0]]),
 `${ash}<path d="M150 40 l-10 30 l14 -6 l-8 28" stroke="#d8c8ff" stroke-width="2.5" fill="none"/><path d="M260 20 l8 26 l-12 -4 l10 24" stroke="#d8c8ff" stroke-width="2" fill="none"/>
 <circle cx="200" cy="110" r="70" fill="url(#${u}l)"/><path d="M20 240 L170 104 L230 104 L390 240Z" fill="url(#${u}m)"/><path d="M170 104 q30 18 60 0" fill="#ff8a2a"/>
 <path d="M190 108 q-14 50 -40 132 h16 q20 -70 30 -130z M214 108 q20 60 54 132 h14 q-36 -76 -58 -132z" fill="#ff5a1a"/><path d="M193 110 q-12 46 -36 130" stroke="#ffd23f" stroke-width="2" fill="none"/>${embers(r,50,60,200,'#ffb347')}`)},
pol:u=>{const r=R(231),e=earth(u,200,125,62);let fl='';for(let k=1;k<6;k++){fl+=`<path d="M200 63 C${200-40-k*28} ${40-k*8} ${200-40-k*28} ${210+k*8} 200 187" stroke="#5fc4ff" stroke-width="1.6" fill="none" opacity="${(.8-k*.12).toFixed(2)}"/><path d="M200 63 C${200+40+k*28} ${40-k*8} ${200+40+k*28} ${210+k*8} 200 187" stroke="#5fc4ff" stroke-width="1.6" fill="none" opacity="${(.8-k*.12).toFixed(2)}"/>`}
 return S(u,[[0,'#02040c'],[1,'#06101c']],e.d,
 `${stars(r,80,240,.8)}${fl}${e.b}<path d="M200 50 l-6 16 h12z" fill="#ff3b3b"/><path d="M200 200 l-6 -16 h12z" fill="#e8e8e8"/>
 <g transform="translate(330 60)"><circle r="34" fill="#1a2230" stroke="#c9ced6" stroke-width="3"/><path d="M0 -26 l7 26 l-7 26 l-7 -26z" fill="#ff3b3b" transform="rotate(160)"/><path d="M0 -26 l7 26 l-7 26 l-7 -26z" fill="#fff" opacity=".35" transform="rotate(20)"/><circle r="4" fill="#c9ced6"/></g>
 <path d="M150 74 q50 -22 100 0" stroke="#5fff9a" stroke-width="5" fill="none" opacity=".55"/>`)},
gamma:u=>{const r=R(241),e=earth(u,350,190,26);
 return S(u,[[0,'#04020c'],[1,'#0c0418']],e.d+rad(u+'n',[[0,'#c77dff',.55],[.5,'#ff3b9a',.2],[1,'#000',0]])+rad(u+'s',[[0,'#fff'],[.2,'#e8d8ff'],[1,'#c77dff',0]])+blur(u+'b',5),
 `<ellipse cx="80" cy="70" rx="160" ry="100" fill="url(#${u}n)"/>${stars(r,120,240,.9)}<circle cx="80" cy="70" r="50" fill="url(#${u}s)"/>
 ${[0,1,2,3,4,5,6,7,8,9,10,11].map(k=>`<line x1="80" y1="70" x2="${f(80+Math.cos(k*.524)*70)}" y2="${f(70+Math.sin(k*.524)*70)}" stroke="#fff" stroke-width="1" opacity=".6"/>`).join('')}
 <g filter="url(#${u}b)"><path d="M80 70 L360 186" stroke="#d8b8ff" stroke-width="22" opacity=".6"/></g><path d="M80 70 L345 184" stroke="#fff" stroke-width="4"/>${e.b}`)},
rapture:u=>{const r=R(251);let ppl='';for(let k=0;k<8;k++){const x=70+k*36+r()*10,y=200-k%3*40-r()*40;ppl+=`<g opacity="${(.4+(220-y)/200).toFixed(2)}">${fig(x,y,12,'#fff6e0')}</g>`}
 return S(u,[[0,'#fff6d8'],[.35,'#f0b878'],[.75,'#7a4a6a'],[1,'#2a1a30']],rad(u+'g',[[0,'#fff'],[.4,'#fff6d8',.8],[1,'#fff6d8',0]]),
 `<circle cx="200" cy="10" r="150" fill="url(#${u}g)"/>${[0,1,2,3,4,5,6,7,8].map(k=>`<polygon points="200,0 ${f(120+k*20)},240 ${f(130+k*20)},240" fill="#fff" opacity=".12"/>`).join('')}
 ${cloud(80,40,26,'#fff1dc',.9)}${cloud(320,46,30,'#fff1dc',.9)}${cloud(200,70,18,'#ffe6c0',.7)}${ppl}<path d="M0 214 Q200 204 400 216 L400 240 L0 240Z" fill="#1a1020"/>
 <g transform="translate(330 120)">${phone(0,0,56,96)}<rect x="5" y="14" width="46" height="72" rx="3" fill="#2a1a30"/><rect x="9" y="18" width="20" height="10" rx="2" fill="#ff2b55"/>${label(19,26,'LIVE','#fff',8,800)}<text x="10" y="78" fill="#fff" font-family="Barlow" font-size="7">23.09. 💀</text></g>`)},
y2026:u=>{const r=R(261);
 return S(u,[[0,'#0a0404'],[1,'#2a0808']],rad(u+'g',[[0,'#ff5a1a',.6],[1,'#ff5a1a',0]]),
 `<circle cx="200" cy="150" r="150" fill="url(#${u}g)"/>${phone(130,20,140,210)}<rect x="138" y="36" width="124" height="180" rx="6" fill="#140404"/>
 ${label(200,70,'DIE WELT ENDET','#fff',13,800)}<text x="200" y="128" fill="#ff3b1a" font-family="'Black Ops One',Impact,sans-serif" font-size="46" text-anchor="middle">2026</text>
 ${fire(r,140,262,214,16)}<rect x="150" y="140" width="100" height="6" rx="3" fill="#3a1010"/><rect x="150" y="140" width="${f(70+r()*20)}" height="6" rx="3" fill="#ff3b1a"/>
 ${[0,1,2].map(k=>`<g transform="translate(${290} ${60+k*46})"><circle r="13" fill="#2a0e0e"/><path d="M-5 -4 l10 4 l-10 4z" fill="#fff"/><text x="22" y="4" fill="#ffb3a3" font-family="Barlow" font-size="11">${['2,4 Mio.','890 Tsd.','1,1 Mio.'][k]}</text></g>`).join('')}`)},
nibiru:u=>{const r=R(271),e=earth(u,120,170,60);
 return S(u,[[0,'#060308'],[1,'#140a10']],e.d+rad(u+'p',[[0,'#d8503a'],[.6,'#8a1e14'],[1,'#2a0604']],.35,.35,.75)+rad(u+'h',[[0,'#ff3b1a',.4],[1,'#ff3b1a',0]]),
 `${stars(r,100,240,.8)}<circle cx="300" cy="80" r="130" fill="url(#${u}h)"/><circle cx="300" cy="80" r="78" fill="url(#${u}p)"/>${[0,1,2].map(k=>`<ellipse cx="${300+k*6}" cy="${60+k*24}" rx="${70-k*10}" ry="5" fill="#5a1008" opacity=".4"/>`).join('')}
 ${e.b}<circle cx="300" cy="80" r="92" fill="none" stroke="#5fe0ff" stroke-width="2" stroke-dasharray="8 6"/>${label(300,190,'„GESICHTET" SEIT 2003','#5fe0ff',12)}`)},
zeit:u=>{const r=R(281);let vines='';for(let k=0;k<14;k++){const x=r()*400;vines+=`<path d="M${f(x)} ${f(40+r()*60)} q${f((r()-.5)*20)} 30 ${f((r()-.5)*10)} 70" stroke="#3a6a2a" stroke-width="3" fill="none"/>`}
 return S(u,[[0,'#8a9aa0'],[.6,'#c8c0a8'],[1,'#e0d0a8']],lin(u+'f',[[0,'#fff',0],[1,'#fff',.35]]),
 `${city(r,190,'#5a5e5a',{hmin:60,hmax:160,lit:0})}${vines}<rect x="0" y="0" width="400" height="240" fill="url(#${u}f)"/><path d="M0 188 L400 188 L400 240 L0 240Z" fill="#6a6a5e"/><path d="M180 188 L120 240 M220 188 L280 240" stroke="#8a8a7a" stroke-width="2"/>
 ${[0,1,2,3,4,5].map(k=>`<path d="M${30+k*70} 240 q4 -16 10 -22 q4 10 2 22" fill="#4a7a3a"/>`).join('')}${fig(200,228,30,'#1a1a1e')}<rect x="206" y="174" width="12" height="20" rx="2" fill="#0a0a0e"/>
 <g transform="translate(330 60)"><circle r="30" fill="#f2ead8" stroke="#2a2a2e" stroke-width="3"/><line x1="0" y1="0" x2="-12" y2="-14" stroke="#2a2a2e" stroke-width="3"/><line x1="0" y1="0" x2="-20" y2="4" stroke="#2a2a2e" stroke-width="2"/><path d="M-36 -10 a36 36 0 0 1 20 -24" stroke="#c8102e" stroke-width="3" fill="none"/><path d="M-20 -36 l6 4 l-8 3z" fill="#c8102e"/></g>${label(70,40,'JAHR 2055?','#2a2a2e',16,800)}`)},
ufo:u=>{const r=R(291);let grid='';for(let k=0;k<8;k++)grid+=`<line x1="${f(150+k*14)}" y1="96" x2="${f(60+k*40)}" y2="232" stroke="#5fe0ff" stroke-width="1" opacity=".5"/>`;for(let k=0;k<5;k++)grid+=`<line x1="${f(150-k*20)}" y1="${f(110+k*28)}" x2="${f(250+k*20)}" y2="${f(110+k*28)}" stroke="#5fe0ff" stroke-width="1" opacity=".4"/>`;
 return S(u,[[0,'#02040a'],[.7,'#0a1424'],[1,'#14243a']],lin(u+'beam',[[0,'#5fe0ff',.55],[1,'#5fe0ff',.05]])+lin(u+'hull',[[0,'#8a96a6'],[1,'#2a3240']]),
 `${stars(r,70,140,.7)}<polygon points="160,96 240,96 340,232 60,232" fill="url(#${u}beam)"/>${grid}
 <ellipse cx="200" cy="82" rx="150" ry="26" fill="url(#${u}hull)"/><ellipse cx="200" cy="74" rx="70" ry="22" fill="#5a6676"/><ellipse cx="200" cy="96" rx="40" ry="8" fill="#9ff3ff"/>${[0,1,2,3,4,5,6,7].map(k=>`<circle cx="${70+k*37}" cy="${86+Math.abs(3.5-k)*2}" r="4" fill="${k%2?'#ff2b2b':'#ffd23f'}"/>`).join('')}
 ${city(r,236,'#05080e',{hmin:20,hmax:70,lit:.2,lc:'#9ff3ff'})}<g opacity=".7"><path d="M180 170 q20 -30 40 0 q-20 20 -40 0z" fill="none" stroke="#9ff3ff" stroke-width="2"/><circle cx="194" cy="166" r="3" fill="#9ff3ff"/><circle cx="206" cy="166" r="3" fill="#9ff3ff"/></g>${label(320,40,'HOLOGRAMM?','#5fe0ff',12)}`)},
sim:u=>{const r=R(301);let px='';for(let k=0;k<120;k++){const x=230+r()*170,y=r()*240;px+=`<rect x="${f(x)}" y="${f(y)}" width="${f(3+r()*6)}" height="${f(3+r()*6)}" fill="#5fff9a" opacity="${(.2+r()*.6).toFixed(2)}"/>`}
 let wire='';for(let k=0;k<10;k++)wire+=`<line x1="${230+k*18}" y1="0" x2="${230+k*18}" y2="240" stroke="#2aff7a" stroke-width=".8" opacity=".5"/><line x1="230" y1="${k*26}" x2="400" y2="${k*26}" stroke="#2aff7a" stroke-width=".8" opacity=".5"/>`;
 return S(u,[[0,'#87b8e0'],[.6,'#d8c8a8'],[1,'#7a8a5a']],lin(u+'d',[[0,'#000',0],[1,'#000',1]],1,0),
 `${city(r,200,'#4a5a6a',{hmin:40,hmax:120,lit:0,x1:300})}<path d="M0 200 L400 200 L400 240 L0 240Z" fill="#4a5a3a"/>${tree(60,204,50,'#2a3a2a')}
 <rect x="220" y="0" width="180" height="240" fill="url(#${u}d)"/>${wire}${px}
 <g transform="translate(320 120)"><circle r="40" fill="#0a0a0a" stroke="#ff2b2b" stroke-width="4"/><path d="M-14 -14 a20 20 0 1 0 28 0" stroke="#ff2b2b" stroke-width="5" fill="none" stroke-linecap="round"/><line x1="0" y1="-24" x2="0" y2="-2" stroke="#ff2b2b" stroke-width="5" stroke-linecap="round"/></g>`)},
amoc:u=>{const r=R(311);let snow='';for(let k=0;k<90;k++)snow+=`<circle cx="${f(r()*400)}" cy="${f(r()*240)}" r="${f(.8+r()*1.8)}" fill="#fff" opacity="${(.4+r()*.6).toFixed(2)}"/>`;
 let ice='';for(let k=0;k<30;k++)ice+=`<path d="M${f(k*14)} 200 l4 ${f(6+r()*16)} l4 ${f(-6-r()*16)}" fill="#dff4ff"/>`;
 return S(u,[[0,'#3a4a60'],[.6,'#8aa0b8'],[1,'#d8e6f0']],lin(u+'ic',[[0,'#e8f6ff'],[1,'#9ac0d8']]),
 `${city(r,196,'#5a6a80',{hmin:40,hmax:110,lit:.05,lc:'#ffe0a0'})}<rect x="0" y="196" width="400" height="44" fill="url(#${u}ic)"/>${ice}
 <path d="M30 70 Q120 10 220 60" stroke="#ff4a2a" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M240 70 Q300 100 350 70" stroke="#ff4a2a" stroke-width="10" fill="none" stroke-linecap="round" opacity=".45" stroke-dasharray="10 10"/>
 <path d="M220 52 l20 8 l-18 10" stroke="#fff" stroke-width="3" fill="none"/><path d="M216 48 l12 26" stroke="#fff" stroke-width="3"/><g transform="translate(150 212)"><path d="M-50 0 h100 l-12 16 h-76z" fill="#2a3a4a"/><rect x="-10" y="-30" width="8" height="30" fill="#2a3a4a"/></g>${snow}`)},
meer:u=>{const r=R(321);let refl='';for(let k=0;k<26;k++)refl+=`<rect x="${f(r()*400)}" y="${f(170+r()*66)}" width="${f(10+r()*30)}" height="2" fill="#ffd27a" opacity="${(.2+r()*.4).toFixed(2)}"/>`;
 return S(u,[[0,'#1a1a2e'],[.55,'#5a4060'],[1,'#c07a5a']],lin(u+'w',[[0,'#2a5a7a',.9],[1,'#0a1a2a']]),
 `${city(r,190,'#14141e',{hmin:60,hmax:150,lit:.25,lc:'#ffd27a'})}<rect x="0" y="160" width="400" height="80" fill="url(#${u}w)"/>${refl}
 ${[0,1,2,3,4].map(k=>`<path d="M0 ${164+k*14} Q50 ${158+k*14} 100 ${164+k*14} T200 ${164+k*14} T300 ${164+k*14} T400 ${164+k*14}" stroke="#7ab8d8" stroke-width="1.2" fill="none" opacity="${(.5-k*.08).toFixed(2)}"/>`).join('')}
 <g transform="translate(220 176)"><path d="M-26 0 h52 l-8 10 h-36z" fill="#d8c8a8"/>${fig(-4,0,10,'#2a2a30')}${fig(8,0,9,'#2a2a30')}</g><rect x="40" y="120" width="40" height="4" fill="#c8102e"/>${label(60,116,'EXIT','#c8102e',9)}<line x1="0" y1="140" x2="400" y2="140" stroke="#c8102e" stroke-dasharray="4 6" opacity=".6"/>${label(360,134,'1900','#ffb3a3',10)}`)},
methan:u=>{const r=R(331);let bub='';for(let k=0;k<26;k++)bub+=`<circle cx="${f(160+r()*80)}" cy="${f(60+r()*120)}" r="${f(2+r()*6)}" fill="none" stroke="#bff" stroke-width="1.2" opacity="${(.3+r()*.5).toFixed(2)}"/>`;
 return S(u,[[0,'#1a2030'],[.6,'#4a5a6a'],[1,'#8a8a7a']],rad(u+'c',[[0,'#000'],[.7,'#1a1410'],[1,'#3a3028']]),
 `${hill(r,150,20,'#5a5a4a')}${[0,1,2,3,4,5,6].map(k=>pine(30+k*60+r()*20,150+r()*10,30+r()*20,'#1a2a22')).join('')}<path d="M0 170 Q200 160 400 172 L400 240 L0 240Z" fill="#7a7060"/>
 <ellipse cx="200" cy="196" rx="70" ry="28" fill="url(#${u}c)"/>${bub}${flame(200,186,26)}${flame(186,190,14,.8)}${flame(216,190,16,.8)}
 ${[0,1,2,3,4,5,6].map(k=>`<path d="M${f(40+r()*320)} ${f(186+r()*40)} l${f((r()-.5)*40)} ${f(r()*10)} l${f((r()-.5)*30)} ${f(r()*10)}" stroke="#3a3428" stroke-width="2" fill="none"/>`).join('')}${label(80,40,'CH₄','#ffd23f',22,800)}`)},
brand:u=>{const r=R(341);let tr='';for(let k=0;k<22;k++){const x=k*19+r()*8;tr+=pine(x,206,40+r()*40,'#140806')}
 return S(u,[[0,'#2a0804'],[.4,'#a02a0a'],[.75,'#ff7a1a'],[1,'#ffd27a']],lin(u+'s',[[0,'#3a1a10',.9],[1,'#3a1a10',0]]),
 `<rect x="0" y="0" width="400" height="140" fill="url(#${u}s)"/>${smoke(r,100,150,150,'#4a2214',.5)}${smoke(r,300,150,160,'#3a1a10',.5)}
 ${fire(r,0,400,200,18)}${tr}${fire(r,10,390,214,10)}<rect x="0" y="214" width="400" height="26" fill="#0a0403"/>
 <g transform="translate(290 60) rotate(-8)"><rect x="-30" y="-5" width="60" height="10" rx="5" fill="#e8e0d0"/><rect x="-6" y="-20" width="8" height="40" fill="#e8e0d0"/><rect x="24" y="-12" width="5" height="12" fill="#e8e0d0"/><path d="M-10 6 q-40 30 -70 34 q30 -10 60 -40z" fill="#ff3b3b" opacity=".75"/></g>${embers(r,60,60,230)}`)},
insekten:u=>{const r=R(351);let fl='';for(let k=0;k<16;k++){const x=k*26+r()*10,h=50+r()*50;fl+=`<path d="M${f(x)} 240 Q${f(x+6)} ${f(240-h*.6)} ${f(x+16)} ${f(240-h)}" stroke="#6a6a3a" stroke-width="2.5" fill="none"/><g fill="#8a6a3a">${[0,1,2,3,4].map(p=>`<ellipse cx="${f(x+16+Math.cos(p*1.26)*6)}" cy="${f(240-h+4+Math.sin(p*1.26)*6+6)}" rx="4" ry="2.4"/>`).join('')}</g>`}
 const bee=(x,y,s,rot)=>`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><ellipse rx="12" ry="8" fill="#ffd23f"/><rect x="-4" y="-8" width="3.5" height="16" fill="#1a1208"/><rect x="3" y="-7" width="3.5" height="14" fill="#1a1208"/><ellipse cx="-2" cy="-12" rx="7" ry="5" fill="#dff4ff" opacity=".75"/><circle cx="13" cy="0" r="4.5" fill="#1a1208"/></g>`;
 return S(u,[[0,'#c8b890'],[.6,'#a8946a'],[1,'#6a5a3a']],rad(u+'m',[[0,'#fff',.12],[1,'#fff',.02]]),
 `${fl}<rect x="0" y="226" width="400" height="14" fill="#4a3a22"/>${bee(80,232,.7,170)}${bee(130,234,.6,190)}${bee(330,232,.65,160)}
 <g transform="translate(240 96)"><circle r="54" fill="url(#${u}m)" stroke="#2a2218" stroke-width="7"/><rect x="34" y="34" width="14" height="60" rx="5" fill="#2a2218" transform="rotate(-45 41 64)"/>${bee(0,0,2.1,-12)}</g>${label(70,40,'−75 %','#2a2218',26,800)}`)},
emp:u=>{const r=R(361);let rings='';for(let k=1;k<6;k++)rings+=`<ellipse cx="200" cy="30" rx="${k*70}" ry="${k*30}" fill="none" stroke="#bfefff" stroke-width="${f(3-k*.4)}" opacity="${(.8-k*.13).toFixed(2)}"/>`;
 let cars='';for(let k=0;k<6;k++){const x=20+k*66;cars+=`<g><rect x="${x}" y="218" width="44" height="12" rx="3" fill="#0a0c10"/><rect x="${x+8}" y="210" width="26" height="10" rx="3" fill="#0a0c10"/></g>`}
 return S(u,[[0,'#0a1424'],[.5,'#142034'],[1,'#1a1a24']],rad(u+'f',[[0,'#fff'],[.15,'#dff8ff'],[1,'#7fdcff',0]])+blur(u+'b',3),
 `<circle cx="200" cy="30" r="120" fill="url(#${u}f)"/>${rings}${city(r,214,'#06080c',{hmin:40,hmax:120,lit:0})}
 <g filter="url(#${u}b)">${[0,1,2].map(k=>`<path d="M${80+k*120} 80 l-10 20 l12 -2 l-8 22" stroke="#bfefff" stroke-width="2" fill="none"/>`).join('')}</g><rect x="0" y="230" width="400" height="10" fill="#050608"/>${cars}`)},
drohnen:u=>{const r=R(371);let d='';for(let k=0;k<46;k++){const x=r()*400,y=20+r()*130,s=3+((y-20)/130)*5;d+=`<g transform="translate(${f(x)} ${f(y)})"><line x1="${-s}" y1="${-s*.6}" x2="${s}" y2="${s*.6}" stroke="#0a0a0e" stroke-width="${f(s*.35)}"/><line x1="${-s}" y1="${s*.6}" x2="${s}" y2="${-s*.6}" stroke="#0a0a0e" stroke-width="${f(s*.35)}"/><circle r="${f(s*.4)}" fill="#0a0a0e"/><circle r="${f(s*.18)}" fill="#ff2b2b"/></g>`}
 return S(u,[[0,'#140a10'],[.55,'#3a1a24'],[1,'#7a3a2a']],rad(u+'g',[[0,'#ff2b2b',.25],[1,'#ff2b2b',0]]),
 `${stars(r,20,90,.4)}<rect width="400" height="240" fill="url(#${u}g)"/>${d}${[[90,70,1.3],[300,50,1.6],[210,120,1]].map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-12" y="-4" width="24" height="8" rx="3" fill="#0a0a0e"/>${[[-18,-8],[18,-8],[-18,8],[18,8]].map(([a,b])=>`<line x1="0" y1="0" x2="${a}" y2="${b}" stroke="#0a0a0e" stroke-width="3"/><ellipse cx="${a}" cy="${b}" rx="10" ry="2.2" fill="#0a0a0e" opacity=".8"/>`).join('')}<circle cx="0" cy="5" r="3" fill="#ff2b2b"/><path d="M0 8 L-30 120 L30 120Z" fill="#ff2b2b" opacity=".08"/></g>`).join('')}${city(r,222,'#0a0608',{hmin:30,hmax:90,lit:.12,lc:'#ff8a5a'})}
 ${[0,1,2].map(k=>`<line x1="${f(100+k*90)}" y1="${f(100+k*10)}" x2="${f(90+k*95)}" y2="200" stroke="#ff2b2b" stroke-width="1" opacity=".55"/>`).join('')}`)},
ww3:u=>{const r=R(381);let mis='';for(let k=0;k<7;k++){const x0=r()*120,x1=200+r()*200,h=120+r()*80;mis+=`<path d="M${f(x0)} 220 Q${f((x0+x1)/2)} ${f(220-h)} ${f(x1)} ${f(60+r()*50)}" stroke="#e8e0d0" stroke-width="2" fill="none" opacity=".6"/><circle cx="${f(x1)}" cy="${f(60+r()*50)}" r="3" fill="#ffd23f"/>`}
 const tank=(x,s)=>`<g transform="translate(${x} 216) scale(${s})" fill="#0a0806"><rect x="-26" y="-10" width="52" height="12" rx="5"/><rect x="-16" y="-20" width="30" height="11" rx="3"/><rect x="10" y="-17" width="30" height="4"/></g>`;
 return S(u,[[0,'#140a06'],[.5,'#5a2a12'],[1,'#c0602a']],'',
 `${mis}${[[300,70,40],[360,100,28],[250,90,22]].map(([x,y,rr])=>`<circle cx="${x}" cy="${y}" r="${rr}" fill="#ffb347" opacity=".55"/><circle cx="${x}" cy="${y}" r="${rr*.45}" fill="#fff2c0"/>`).join('')}${smoke(r,320,200,120,'#2a1a14',.55)}${smoke(r,60,200,90,'#3a2418',.5)}${fire(r,300,350,206,14)}${ruins(r,206,'#1a0e08',20,70)}${hill(r,214,8,'#0a0604')}${tank(120,1.2)}${tank(220,.9)}${embers(r,40,100,230)}`)},
deepfake:u=>{const r=R(391);let px='';for(let k=0;k<70;k++){const x=200+r()*70,y=50+r()*120;px+=`<rect x="${f(x)}" y="${f(y)}" width="${f(4+r()*8)}" height="${f(4+r()*8)}" fill="${['#ff2b55','#5fe0ff','#e8c0a0','#2a2a3a'][k%4]}" opacity="${(.5+r()*.5).toFixed(2)}"/>`}
 return S(u,[[0,'#06060a'],[1,'#14141e']],lin(u+'sc',[[0,'#1a2a4a'],[1,'#0a1428']]),
 `<rect x="40" y="20" width="320" height="190" rx="10" fill="#111"/><rect x="50" y="30" width="300" height="170" fill="url(#${u}sc)"/>
 <path d="M200 60 c-34 0 -50 26 -50 52 c0 30 18 48 50 50z" fill="#e8c0a0"/><path d="M200 60 c-30 0 -50 14 -54 40 c10 -20 30 -26 54 -26z" fill="#3a2a20"/><circle cx="182" cy="108" r="4" fill="#2a1a10"/><path d="M178 136 q10 6 22 2" stroke="#8a4a3a" stroke-width="3" fill="none"/>
 <path d="M140 200 q10 -36 60 -38 v38z" fill="#2a2a3a"/>${px}<line x1="200" y1="40" x2="200" y2="200" stroke="#5fe0ff" stroke-width="1.5" stroke-dasharray="3 3"/>
 <rect x="50" y="168" width="300" height="32" fill="#c8102e"/>${label(120,189,'EILMELDUNG','#fff',14,800)}<rect x="190" y="178" width="140" height="4" rx="2" fill="#fff" opacity=".7"/><rect x="190" y="186" width="90" height="4" rx="2" fill="#fff" opacity=".7"/>
 <rect x="170" y="210" width="60" height="16" fill="#1a1a1a"/>${label(300,22,'ECHT ODER KI?','#5fe0ff',12)}`)},
lieferkette:u=>{const r=R(401);let ct='';for(let row=0;row<5;row++)for(let c=0;c<9;c++)if(r()<.85-row*.1)ct+=`<rect x="${20+c*26}" y="${200-row*14}" width="24" height="12" fill="${['#c8102e','#2a6ad0','#e0a020','#2a8a5a','#8a8f98'][(c+row)%5]}" stroke="#0a0a0a" stroke-width=".8"/>`;
 return S(u,[[0,'#2a3040'],[.6,'#6a6a7a'],[1,'#a89a8a']],'',
 `<g stroke="#1a1e26" stroke-width="5" fill="none"><path d="M280 220 V40 H380 M300 40 V20 M340 40 L380 70"/><path d="M286 60 L326 40 M286 100 L320 40"/></g><line x1="360" y1="40" x2="360" y2="110" stroke="#1a1e26" stroke-width="1.5"/><rect x="348" y="110" width="24" height="12" fill="#e0a020"/>
 ${ct}<rect x="0" y="212" width="400" height="28" fill="#1a2430"/><path d="M250 214 h150 v-20 h-120z" fill="#141a22"/><rect x="300" y="180" width="30" height="16" fill="#e8e8e8"/>
 <g transform="translate(70 60)"><circle r="30" fill="#c8102e"/><path d="M-12 -12 L12 12 M12 -12 L-12 12" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>${label(200,40,'LIEFERUNG VERZÖGERT','#fff',13)}`)},
kabel:u=>{const r=R(411);let sp='';for(let k=0;k<14;k++)sp+=`<line x1="200" y1="190" x2="${f(200+(r()-.5)*70)}" y2="${f(190-r()*50)}" stroke="#bfefff" stroke-width="1.2"/>`;
 return S(u,[[0,'#0a2a40'],[.5,'#061828'],[1,'#020a12']],rad(u+'g',[[0,'#7fdcff',.7],[1,'#7fdcff',0]])+lin(u+'ray',[[0,'#7fdcff',.18],[1,'#7fdcff',0]]),
 `${[0,1,2].map(k=>`<polygon points="${80+k*110},0 ${110+k*110},0 ${150+k*110},240 ${90+k*110},240" fill="url(#${u}ray)"/>`).join('')}<path d="M0 212 Q100 200 200 214 T400 208 L400 240 L0 240Z" fill="#14202a"/>
 <path d="M0 196 Q100 186 190 192" stroke="#2a2a30" stroke-width="14" fill="none"/><path d="M210 192 Q300 200 400 186" stroke="#2a2a30" stroke-width="14" fill="none"/><path d="M0 196 Q100 186 190 192" stroke="#ffd23f" stroke-width="2" fill="none" stroke-dasharray="6 10"/><path d="M210 192 Q300 200 400 186" stroke="#3a3a40" stroke-width="2" fill="none" stroke-dasharray="6 10"/>
 <circle cx="200" cy="190" r="50" fill="url(#${u}g)"/>${sp}<g transform="translate(250 110) rotate(20)"><path d="M0 0 q20 -10 40 0 l10 20 h-60z" fill="#3a3a40"/><path d="M-6 20 l-14 30 M56 20 l14 30" stroke="#ff8a2a" stroke-width="5"/></g>${label(90,40,'99 % DES INTERNETS','#7fdcff',13)}${label(90,56,'LÄUFT UNTER WASSER','#7fdcff',11,600)}`)},
qday:u=>{const r=R(421);let tiers='';[[120,34],[100,64],[80,94],[62,124]].forEach(([w,y],k)=>{tiers+=`<rect x="${200-w/2}" y="${y}" width="${w}" height="10" rx="4" fill="url(#${u}gd)"/>`;for(let c=0;c<6;c++)tiers+=`<rect x="${f(200-w/2+8+c*(w-16)/5-2)}" y="${y+10}" width="4" height="20" fill="#c89a3a"/>`});
 const lock=(x,y,br)=>`<g transform="translate(${x} ${y})"><path d="M-12 0 v-12 a12 12 0 0 1 24 0 ${br?'v-6':'v12'}" stroke="#c9ced6" stroke-width="5" fill="none"/><rect x="-18" y="0" width="36" height="28" rx="4" fill="#8a8f98"/><circle cx="0" cy="12" r="4" fill="#2a2e36"/></g>`;
 return S(u,[[0,'#04060c'],[1,'#0c1424']],lin(u+'gd',[[0,'#ffe8a0'],[.5,'#d8a040'],[1,'#8a6020']],1,0)+rad(u+'g',[[0,'#5fe0ff',.4],[1,'#5fe0ff',0]]),
 `${stars(r,30,240,.4)}<circle cx="200" cy="100" r="120" fill="url(#${u}g)"/><rect x="198" y="0" width="4" height="34" fill="#c89a3a"/>${tiers}<rect x="186" y="154" width="28" height="20" rx="4" fill="#d8a040"/>
 ${lock(70,170,1)}${lock(330,170,1)}${lock(120,206,1)}${lock(280,206,0)}${[0,1,2,3,4,5].map(k=>`<text x="${f(30+r()*340)}" y="${f(20+r()*200)}" fill="#5fe0ff" opacity=".5" font-family="monospace" font-size="10">|ψ⟩</text>`).join('')}`)},
y2038:u=>{const r=R(431);
 return S(u,[[0,'#0a0a08'],[1,'#1a1a12']],rad(u+'g',[[0,'#9bff8a',.25],[1,'#9bff8a',0]]),
 `<rect x="70" y="20" width="260" height="180" rx="14" fill="#d8d0b8"/><rect x="88" y="36" width="224" height="140" rx="8" fill="#0a140a"/><rect x="88" y="36" width="224" height="140" fill="url(#${u}g)"/>
 <text x="100" y="66" fill="#9bff8a" font-family="monospace" font-size="13">19.01.2038 03:14:07</text><text x="100" y="92" fill="#9bff8a" font-family="monospace" font-size="13">+1 Sekunde …</text>
 <text x="100" y="128" fill="#ff5a5a" font-family="monospace" font-size="20">13.12.1901</text><text x="100" y="152" fill="#ff5a5a" font-family="monospace" font-size="11">ERROR: INT32 OVERFLOW</text>
 ${[0,1,2,3,4,5,6,7].map(k=>`<rect x="88" y="${f(36+r()*140)}" width="224" height="2" fill="#9bff8a" opacity=".15"/>`).join('')}<rect x="150" y="200" width="100" height="14" fill="#b8b098"/><rect x="110" y="214" width="180" height="16" rx="4" fill="#c8c0a8"/>`)},
zvirus:u=>{const r=R(441),v=virus(u,250,100,30,'#2a6a8a','#7fffd4',12);
 return S(u,[[0,'#d8eef8'],[.5,'#7ab8d8'],[1,'#2a5a7a']],v.d+lin(u+'i',[[0,'#e8f8ff',.9],[1,'#9ad0e8',.6]]),
 `<path d="M0 0 H400 V40 Q300 70 200 50 T0 60Z" fill="#f2fbff"/>${[0,1,2,3,4,5,6,7,8].map(k=>`<path d="M${20+k*45} 50 l6 ${f(20+r()*24)} l6 ${f(-20-r()*24)}" fill="#e8f8ff"/>`).join('')}
 <path d="M0 240 V150 Q100 130 200 150 T400 140 V240Z" fill="url(#${u}i)"/>${v.b}<rect x="200" y="58" width="100" height="90" rx="10" fill="#cfefff" opacity=".35"/>
 <g stroke="#f2ead8" stroke-width="6" fill="none" stroke-linecap="round"><path d="M40 200 q40 -40 90 -10"/><path d="M60 214 q30 -20 70 0"/><path d="M90 230 q20 -50 70 -40"/></g><circle cx="140" cy="186" r="12" fill="#f2ead8"/>${label(330,210,'30.000 JAHRE ALT','#14384a',12)}`)},
tsunami:u=>{const r=R(451);let foam='';for(let k=0;k<24;k++)foam+=`<circle cx="${f(40+k*14+r()*6)}" cy="${f(56+Math.sin(k*.5)*8+r()*6)}" r="${f(4+r()*6)}" fill="#eaf8ff" opacity=".85"/>`;
 return S(u,[[0,'#1a2230'],[.6,'#3a4a5a'],[1,'#6a7a80']],lin(u+'w',[[0,'#3a8ab0'],[.5,'#145a80'],[1,'#062a40']]),
 `<path d="M0 240 V140 Q20 60 120 50 Q260 36 330 70 Q380 100 370 150 Q340 110 300 120 Q260 140 240 240Z" fill="url(#${u}w)"/>${foam}<path d="M330 70 Q380 100 370 150 Q345 118 310 122" fill="#eaf8ff" opacity=".7"/>
 ${[0,1,2,3,4,5].map(k=>`<path d="M${f(30+k*40)} ${f(100+k*14)} q40 -10 80 4" stroke="#7fd0f0" stroke-width="2" fill="none" opacity=".5"/>`).join('')}${city(r,226,'#2a2e36',{hmin:20,hmax:70,lit:.1,x0:220,x1:410})}<rect x="200" y="224" width="200" height="16" fill="#1a1e24"/>${fig(330,226,10,'#0a0c10')}${fig(350,226,9,'#0a0c10')}
 <path d="M300 40 l20 -24 l24 24z" fill="#3a2a2a" opacity=".7"/>${label(80,30,'LA PALMA?','#eaf8ff',12)}`)},
goo:u=>{const r=R(461);let bots='';for(let k=0;k<70;k++){const x=r()*400,y=120+r()*120;bots+=`<circle cx="${f(x)}" cy="${f(y)}" r="${f(1+r()*1.5)}" fill="#dfe6ee" opacity="${(.5+r()*.5).toFixed(2)}"/>`}
 return S(u,[[0,'#1a1e24'],[.6,'#3a4048'],[1,'#5a6068']],lin(u+'g',[[0,'#b8c0c8'],[.4,'#6a727c'],[1,'#2a2e34']]),
 `${city(r,170,'#14181e',{hmin:40,hmax:120,lit:.15,lc:'#ffd27a'})}<path d="M0 240 V160 Q40 120 80 150 Q120 100 170 140 Q210 120 240 150 Q290 110 330 150 Q370 130 400 160 V240Z" fill="url(#${u}g)"/>
 <path d="M70 150 q10 -40 18 -60 q8 20 4 64z M240 150 q14 -50 30 -70 q4 30 -10 72z" fill="#8a929c"/>${bots}
 <g transform="translate(320 60)"><circle r="26" fill="#0a0c10" stroke="#9aa2ad" stroke-width="2"/><g stroke="#dfe6ee" stroke-width="2">${[0,1,2,3,4,5].map(k=>`<line x1="${f(Math.cos(k*1.05)*10)}" y1="${f(Math.sin(k*1.05)*10)}" x2="${f(Math.cos(k*1.05)*20)}" y2="${f(Math.sin(k*1.05)*20)}"/>`).join('')}</g><circle r="8" fill="#9aa2ad"/></g>${label(320,104,'× 1.000.000','#dfe6ee',10)}`)},
alien:u=>{const r=R(471);const ship=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-60 0 L0 -18 L60 0 L0 10Z" fill="#2a3040"/><path d="M-20 -6 L0 -14 L20 -6Z" fill="#5fe0ff"/><circle cx="-40" cy="0" r="3" fill="#ff2b2b"/><circle cx="40" cy="0" r="3" fill="#ff2b2b"/></g>`;
 return S(u,[[0,'#0a0414'],[.55,'#2a1430'],[1,'#7a3a3a']],lin(u+'b',[[0,'#7fff9a',.6],[1,'#7fff9a',.05]]),
 `${stars(r,70,140,.8)}<polygon points="190,90 210,90 250,232 150,232" fill="url(#${u}b)"/>${ship(200,80,2.2)}${ship(80,40,.8)}${ship(330,50,1)}${ship(130,110,.5)}${ship(290,120,.6)}
 ${city(r,232,'#0a0610',{hmin:30,hmax:90,lit:.15,lc:'#ffb36b'})}${smoke(r,320,226,60,'#2a1420',.5)}${fire(r,300,340,226,8)}`)},
zombie:u=>{const r=R(481);let sp='';for(let k=0;k<60;k++)sp+=`<circle cx="${f(r()*400)}" cy="${f(r()*200)}" r="${f(.6+r()*1.6)}" fill="#c8ff6a" opacity="${(.3+r()*.6).toFixed(2)}"/>`;
 const shroom=(x,y,h,c)=>`<path d="M${x} ${y} Q${x+3} ${y-h*.6} ${x+1} ${y-h}" stroke="${c}" stroke-width="2.5" fill="none"/><ellipse cx="${x+1}" cy="${y-h}" rx="4" ry="3" fill="#ffe08a"/>`;
 return S(u,[[0,'#040a06'],[.6,'#0c1a10'],[1,'#1a2a14']],rad(u+'g',[[0,'#c8ff6a',.35],[1,'#c8ff6a',0]]),
 `${[0,1,2,3,4,5,6].map(k=>`<rect x="${10+k*60}" y="0" width="${f(14+r()*10)}" height="240" fill="#081008"/>`).join('')}<circle cx="200" cy="130" r="120" fill="url(#${u}g)"/>${sp}
 <path d="M60 200 Q200 130 340 190" stroke="#2a3a1a" stroke-width="10" fill="none"/><g transform="translate(200 160)"><ellipse rx="22" ry="8" fill="#1a1208"/><circle cx="24" cy="-2" r="7" fill="#1a1208"/><ellipse cx="-26" cy="2" rx="12" ry="7" fill="#1a1208"/>${[0,1,2].map(k=>`<path d="M${-14+k*14} 6 l-8 14 M${-14+k*14} 6 l8 14" stroke="#1a1208" stroke-width="2"/>`).join('')}${shroom(24,-6,52,'#c8b87a')}${shroom(18,-4,34,'#c8b87a')}</g>
 <path d="M0 240 V214 Q200 204 400 216 V240Z" fill="#0a1208"/>${[0,1,2,3,4,5,6,7].map(k=>shroom(30+k*48,226,12+r()*14,'#6a7a4a')).join('')}`)},
chemtrail:u=>{const r=R(491);const plane=(x,y,a)=>`<g transform="translate(${x} ${y}) rotate(${a})"><path d="M0 0 l-14 -2 l-2 -8 l-4 0 l2 9 l-8 1 l8 1 l-2 9 l4 0 l2 -8 l14 -2z" fill="#f2f2f2"/></g>`;
 return S(u,[[0,'#3a7ac8'],[.6,'#7ab8e8'],[1,'#d8ecf8']],'',
 `${[[20,30,380,100,-10],[0,140,400,40,14],[60,0,300,200,-30],[340,0,120,220,40]].map(([x1,y1,x2,y2],k)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#fff" stroke-width="${6-k}" opacity=".75" stroke-linecap="round"/>`).join('')}
 ${plane(380,100,-10)}${plane(400,40,166)}${plane(300,200,-34)}${cloud(80,180,18,'#fff',.8)}<path d="M0 200 Q200 190 400 204 L400 240 L0 240Z" fill="#6a9a4a"/><path d="M0 214 Q200 206 400 218 L400 240 L0 240Z" fill="#4a7a34"/>
 ${fig(110,226,22,'#1a2a1a')}<line x1="114" y1="190" x2="140" y2="164" stroke="#1a2a1a" stroke-width="4" stroke-linecap="round"/>${label(300,226,'ODER KONDENSSTREIFEN?','#fff',12)}`)},
g5:u=>{const r=R(501);let waves='';for(let k=1;k<7;k++)waves+=`<path d="M${200-k*28} ${f(70-k*6)} a${k*28} ${k*28} 0 0 1 ${k*56} 0" stroke="#5fe0ff" stroke-width="2.5" fill="none" opacity="${(.9-k*.12).toFixed(2)}"/>`;
 return S(u,[[0,'#2a1a40'],[.6,'#6a4a7a'],[1,'#d89a8a']],'',
 `${waves}<g stroke="#1a1420" stroke-width="4" fill="none"><path d="M180 240 L200 70 L220 240 M186 190 H214 M190 150 H210 M194 110 H206 M186 190 L210 150 M214 190 L190 150"/></g>
 ${[[178,90],[222,90],[178,120],[222,120]].map(([x,y])=>`<rect x="${x-5}" y="${y-12}" width="10" height="24" rx="2" fill="#e8e8e8"/>`).join('')}${city(r,226,'#1a1420',{hmin:20,hmax:60,lit:.2,lc:'#ffd27a'})}
 ${phone(60,120,36,64)}<rect x="64" y="130" width="28" height="44" rx="2" fill="#2a2a3a"/>${label(78,150,'5G','#5fe0ff',12)}${label(330,60,'STRAHLUNG?','#fff',13)}`)},
ozon:u=>{const r=R(511),e=earth(u,200,170,80);
 return S(u,[[0,'#020610'],[1,'#081428']],e.d+rad(u+'oz',[[.75,'#5fe0ff',0],[.9,'#5fe0ff',.45],[1,'#5fe0ff',0]]),
 `${stars(r,80,240,.8)}<circle cx="200" cy="170" r="112" fill="url(#${u}oz)"/>${e.b}<path d="M160 240 q40 -30 80 0" fill="#e8f8ff"/>
 <circle cx="200" cy="246" r="28" fill="#c77dff" opacity=".45"/><circle cx="200" cy="246" r="16" fill="#c77dff" opacity=".35"/>
 ${[0,1,2,3,4].map(k=>`<line x1="${60+k*70}" y1="0" x2="${f(110+k*45)}" y2="${f(70+Math.abs(2-k)*10)}" stroke="#ffd23f" stroke-width="2" opacity=".7"/><line x1="${f(110+k*45)}" y1="${f(70+Math.abs(2-k)*10)}" x2="${f(90+k*50)}" y2="0" stroke="#ffd23f" stroke-width="1.5" opacity=".4" stroke-dasharray="4 4"/>`).join('')}
 <g transform="translate(330 50)"><circle r="22" fill="#2a8a5a"/><path d="M-10 0 l7 8 l14 -16" stroke="#fff" stroke-width="5" fill="none"/></g>`)},
stillstand:u=>{const r=R(521),e=earth(u,200,130,80,{night:1});
 return S(u,[[0,'#04040a'],[1,'#0a0a14']],e.d+rad(u+'s',[[0,'#ffd27a',.6],[1,'#ffd27a',0]]),
 `${stars(r,90,240,.8)}<circle cx="0" cy="130" r="140" fill="url(#${u}s)"/>${e.b}<path d="M90 60 A120 120 0 0 1 310 60" stroke="#c9ced6" stroke-width="3" fill="none" stroke-dasharray="10 8"/><path d="M304 48 l14 14 l-18 4z" fill="#c9ced6"/>
 <g transform="translate(330 190)"><rect x="-24" y="-24" width="48" height="48" rx="8" fill="#c8102e"/><rect x="-10" y="-12" width="6" height="24" fill="#fff"/><rect x="4" y="-12" width="6" height="24" fill="#fff"/></g>${label(80,220,'1.670 km/h → 0?','#c9ced6',13)}`)},
schwarzloch:u=>{const r=R(531);let st='';for(let k=0;k<120;k++){const a=r()*6.283,d=70+r()*170;st+=`<circle cx="${f(200+Math.cos(a)*d)}" cy="${f(120+Math.sin(a)*d*.6)}" r="${f(.4+r())}" fill="#fff" opacity="${(.3+r()*.7).toFixed(2)}"/>`}
 return S(u,[[0,'#02020a'],[1,'#06040e']],lin(u+'d',[[0,'#ffe8a0'],[.3,'#ff8a2a'],[.6,'#ff4a1a'],[1,'#7a1a3a']],1,0)+rad(u+'g',[[0,'#ff8a2a',.4],[1,'#ff8a2a',0]])+blur(u+'b',4),
 `${st}<circle cx="200" cy="120" r="140" fill="url(#${u}g)"/><ellipse cx="200" cy="120" rx="150" ry="30" fill="none" stroke="url(#${u}d)" stroke-width="16" opacity=".9"/><g filter="url(#${u}b)"><ellipse cx="200" cy="120" rx="54" ry="56" fill="none" stroke="#ffb347" stroke-width="8"/></g>
 <circle cx="200" cy="120" r="48" fill="#000"/><path d="M50 120 Q200 160 350 120" stroke="url(#${u}d)" stroke-width="14" fill="none"/><ellipse cx="200" cy="72" rx="56" ry="10" fill="none" stroke="#ffb347" stroke-width="3" opacity=".7"/>
 <circle cx="340" cy="50" r="10" fill="#4a7ac8"/><path d="M332 52 Q300 70 262 100" stroke="#4a7ac8" stroke-width="3" fill="none" stroke-dasharray="3 4"/>`)}
};
window.DK_ART=(id,uid)=>{const fn=ART[id];return fn?fn('a'+uid):''};
window.DK_ART_IDS=Object.keys(ART);
})();
