/* Endzeit – welche Art Einschlag zu welcher Gefahr gehört (für die Treffer-Effekte in werk.js).
   Der alte gezeichnete Bunker (Szene und eigene Effekte) ist seit 1.3 durch das gemalte Bild ersetzt. */
window.BUNKER=(()=>{
const KIND={atom:'atom',ww3:'atom',emp:'emp',drohnen:'drones',klima:'fire',hitze:'fire',brand:'fire',methan:'fire',wasser:'fire',food:'fire',insekten:'fire',meer:'flood',amoc:'flood',plastik:'flood',ozon:'beam',
 ki:'scan',eye:'scan',jobs:'scan',deepfake:'scan',sonne:'beam',gamma:'beam',asteroid:'meteor',schwarzloch:'meteor',vulkan:'lava',tsunami:'flood',pol:'emp'};
const BYTYPE={atom:'atom',klima:'fire',ki:'scan',bio:'gas',cyber:'glitch',kosmos:'meteor',sozial:'riot',mythos:'static'};
const kindOf=(id,ty)=>KIND[id]||BYTYPE[ty]||'meteor';
return{kindOf}})();
