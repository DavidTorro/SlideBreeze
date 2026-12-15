/** Standalone build-time UI: no dependency on the presentation runtime or a frontend framework. */
export function inspectHtml(width: number, height: number, initial: unknown): string {
  const data = JSON.stringify(initial).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>SlideBreeze inspect</title>
<style>
body{margin:0;background:#888;color:#111;font:16px system-ui}header{position:sticky;top:0;z-index:2;background:#eee;padding:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}button,select,input{font:inherit}main{position:relative;width:${width}px;height:${height}px;margin:24px}img{position:absolute;width:${width}px;height:${height}px}svg{position:absolute;inset:0;touch-action:none;cursor:crosshair}rect{fill:#fff2;stroke:#00e5ff;stroke-width:2}rect[data-kind=zoom_target]{stroke:#ffeb3b}rect[data-kind=group]{stroke:#ff80ab}circle{fill:#f33;stroke:white}text{fill:white;stroke:#111;stroke-width:3;paint-order:stroke;font:18px system-ui;pointer-events:none}#status{white-space:pre-wrap;flex-basis:100%;height:48px;overflow:auto}
</style><header><strong>Inspect</strong><label>Tool <select id="tool"><option value="crop">Crop</option><option value="zoom_target">Zoom target</option><option value="hotspot">Hotspot</option><option value="group">Group (max 8)</option></select></label><label>Label <input id="label" maxlength="200" placeholder="Region or point label"></label><button id="copy">Copy (C)</button><button id="save">Save (S)</button><button id="reset">Reset</button><output id="status" aria-live="polite">Drag rectangles; click hotspots. Coordinates are original image pixels.</output></header>
<main><img src="image" alt="Image being inspected"><svg id="overlay" xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-label="Image annotations"></svg></main>
<script>
const size={width:${width},height:${height}};
let data=${data};
const svg=document.getElementById('overlay'), tool=document.getElementById('tool'), label=document.getElementById('label'), status=document.getElementById('status');
const ns='http://www.w3.org/2000/svg';
function element(name,attrs){const node=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));svg.append(node);return node}
function rectangle(box,kind){return element('rect',{x:box[0],y:box[1],width:box[2],height:box[3],'data-kind':kind})}
function caption(x,y,value){element('text',{x:x+7,y:y+22}).textContent=value}
function render(){svg.replaceChildren();rectangle(data.crop,'crop');if(data.zoom_target)rectangle(data.zoom_target,'zoom_target');for(const h of data.hotspots){element('circle',{cx:h.x,cy:h.y,r:6});caption(h.x,h.y,h.label)}for(const g of data.groups){rectangle(g.box,'group');caption(g.box[0],g.box[1],g.label)}}
function point(event){const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return [Math.max(0,Math.min(size.width-1,Math.round(q.x))),Math.max(0,Math.min(size.height-1,Math.round(q.y)))]}
let start, preview;
svg.addEventListener('pointerdown',event=>{start=point(event);svg.setPointerCapture(event.pointerId)});
svg.addEventListener('pointermove',event=>{if(!start||tool.value==='hotspot')return;const end=point(event);if(preview)preview.remove();preview=rectangle([Math.min(start[0],end[0]),Math.min(start[1],end[1]),Math.abs(end[0]-start[0]),Math.abs(end[1]-start[1])],tool.value)});
svg.addEventListener('pointercancel',()=>{start=undefined;render()});
svg.addEventListener('pointerup',event=>{
 if(!start)return;const end=point(event),begin=start;start=undefined;const kind=tool.value;
 const box=[Math.min(begin[0],end[0]),Math.min(begin[1],end[1]),Math.abs(end[0]-begin[0]),Math.abs(end[1]-begin[1])];
 const text=label.value.trim();
 if(kind==='hotspot'){if(!text){status.textContent='Enter a hotspot label first.';render();return}data.hotspots.push({x:end[0],y:end[1],label:text})}
 else if(box[2]&&box[3]){
  if(kind==='crop'){data.crop=box;delete data.zoom_target}
  else if(kind==='zoom_target'){const c=data.crop;if(box[0]<c[0]||box[1]<c[1]||box[0]+box[2]>c[0]+c[2]||box[1]+box[3]>c[1]+c[3]||box[2]*box[3]>=c[2]*c[3]){status.textContent='Zoom target must be smaller than and inside crop.';render();return}data.zoom_target=box}
  else{if(data.groups.length>=8||!text){status.textContent='Enter a group label; at most 8 groups.';render();return}data.groups.push({box,label:text})}
 }
 status.textContent=kind+': '+(kind==='hotspot'?end.join(', '):box.join(', '));render();
});
async function send(action){try{const response=await fetch('action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,coordinates:data})});const result=await response.text();status.textContent=result}catch(error){status.textContent=String(error)}}
document.getElementById('copy').onclick=()=>send('copy');document.getElementById('save').onclick=()=>send('save');
document.getElementById('reset').onclick=()=>{data={crop:[0,0,size.width,size.height],hotspots:[],groups:[]};render()};
document.addEventListener('keydown',event=>{if(event.target.matches('input,select,textarea')||event.ctrlKey||event.metaKey||event.altKey)return;const key=event.key.toLowerCase();if(key==='c'||key==='s'){event.preventDefault();send(key==='c'?'copy':'save')}});
render();
</script></html>`;
}
