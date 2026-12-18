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
return{img,ready,cover,sprite,on}})();
