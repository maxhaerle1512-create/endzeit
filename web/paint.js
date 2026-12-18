/* 1.3 Gemalte Ebenen: lädt Bilder aus img/ und zeichnet sie auf Canvas (Hintergrund „cover“, freigestellte Gadgets). */
window.PAINT=(()=>{
const cache={};
const cbs=[];let tm=0;function on(f){cbs.push(f)}
function img(n){let i=cache[n];if(!i){i=cache[n]=new Image();i.decoding='async';i.onload=()=>{clearTimeout(tm);tm=setTimeout(()=>cbs.forEach(f=>{try{f()}catch(e){}}),120)};i.src='img/'+n+'.webp'}return i.complete&&i.naturalWidth?i:null}
function ready(list){return list.every(n=>img(n))}
// Hintergrund füllt die Fläche (wie object-fit:cover), fx/fy = Bildpunkt, der in der Mitte bleiben soll (0..1)
function cover(c,n,W,H,fx=.5,fy=.5,zoom=1){const i=img(n);if(!i)return null;const s=Math.max(W/i.naturalWidth,H/i.naturalHeight)*zoom,w=i.naturalWidth*s,h=i.naturalHeight*s;
 const x=Math.min(0,Math.max(W-w,W/2-fx*w)),y=Math.min(0,Math.max(H-h,H/2-fy*h));c.drawImage(i,x,y,w,h);return{x,y,s,w,h}}
// Gadget mittig auf (x,y), Höhe h; optional Leuchten
function sprite(c,n,x,y,h,o={}){const i=img(n);if(!i)return;const w=h*i.naturalWidth/i.naturalHeight;c.save();if(o.a!=null)c.globalAlpha=o.a;
 if(o.rot)c.translate(x,y),c.rotate(o.rot),c.translate(-x,-y);if(o.flip){c.translate(x,0);c.scale(-1,1);c.translate(-x,0)}
 if(o.glow){c.shadowColor=o.glow;c.shadowBlur=o.blur||h*.18}c.drawImage(i,x-w/2,y-h/2,w,h);c.restore()}
// Vorschau: neues Teil hervorheben (pulsierender Goldring + Schild „NEU“)
function mark(c,x,y,h,t){const p=.5+.5*Math.sin(t*4),r=h*.62;c.save();c.globalCompositeOperation='lighter';
 const g=c.createRadialGradient(x,y,r*.3,x,y,r*1.35);g.addColorStop(0,`rgba(255,210,80,${.16+.12*p})`);g.addColorStop(1,'rgba(255,210,80,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,r*1.35,0,7);c.fill();
 c.strokeStyle=`rgba(255,220,120,${.55+.35*p})`;c.lineWidth=Math.max(2,h*.018);c.setLineDash([h*.09,h*.06]);c.lineDashOffset=-t*h*.25;c.beginPath();c.arc(x,y,r*(1+.04*p),0,7);c.stroke();c.restore();
 const fs=Math.max(11,Math.min(22,h*.11));c.save();c.font=`800 ${fs}px Barlow,Arial`;const w=c.measureText('NEU').width+fs*1.3,hh=fs*1.55,ty=Math.max(hh/2+3,y-r*1.08);
 c.fillStyle='rgba(18,19,23,.92)';c.strokeStyle='#ffd23f';c.lineWidth=1.6;c.beginPath();c.moveTo(x-w/2+hh*.3,ty-hh/2);c.lineTo(x+w/2-hh*.3,ty-hh/2);c.lineTo(x+w/2,ty);c.lineTo(x+w/2-hh*.3,ty+hh/2);c.lineTo(x-w/2+hh*.3,ty+hh/2);c.lineTo(x-w/2,ty);c.closePath();c.fill();c.stroke();
 c.fillStyle='#ffd23f';c.textAlign='center';c.textBaseline='middle';c.fillText('NEU',x,ty+1);c.restore()}
return{img,ready,cover,sprite,on,mark}})();
