(() => {
'use strict';
const root=document.documentElement, $=s=>document.querySelector(s);
const mobile=matchMedia('(max-width:760px), (pointer:coarse)'), reduced=matchMedia('(prefers-reduced-motion:reduce)');
const controls=[],targets=new Set(),toast=document.createElement('div');
toast.className='tilt-note';toast.hidden=true;toast.setAttribute('role','status');document.body.append(toast);
let timeout,fade,token=0,enabled=false,reading=false,base=null,frame=0,x=0,y=0,tx=0,ty=0;
const blocked=()=>reduced.matches||root.classList.contains('motion-paused');
const note=msg=>{clearTimeout(fade);toast.textContent=msg;toast.hidden=false;fade=setTimeout(()=>toast.hidden=true,3800)};
function buttons(){
  for(const b of controls){
    b.textContent=reading?'Connecting…':enabled?'Tilt on · Turn off':'Enable phone tilt';
    b.setAttribute('aria-pressed',String(enabled&&!reading))
  }
}
function clear(el){el.style.removeProperty('--hand-x');el.style.removeProperty('--hand-y')}
function center(){
  base=null;tx=ty=x=y=0;cancelAnimationFrame(frame);frame=0;targets.forEach(clear);
}
function off(msg){
  token++;enabled=reading=false;clearTimeout(timeout);window.removeEventListener('deviceorientation',sense);
  center();root.removeAttribute('data-tilt');buttons();if(msg)note(msg)
}
function draw(){
  frame=0;if(!enabled||!targets.size||document.hidden)return;
  x+=(tx-x)*.2;y+=(ty-y)*.2;
  for(const el of targets){el.style.setProperty('--hand-x',x.toFixed(3));el.style.setProperty('--hand-y',y.toFixed(3))}
  if(Math.abs(tx-x)+Math.abs(ty-y)>.005)frame=requestAnimationFrame(draw)
}
function schedule(){if(enabled&&!frame&&targets.size)frame=requestAnimationFrame(draw)}
const rad=Math.PI/180;
function axes(alpha,beta,gamma){
  const a=alpha*rad,b=beta*rad,g=gamma*rad;
  const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
  return {right:[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],up:[-sa*cb,ca*cb,sb],normal:[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg]}
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const scale=v=>Math.sign(v)*Math.min(1,Math.max(0,Math.abs(v)-.012)*3.4);
function sense(e){
  if(!enabled||document.hidden||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
  const m=axes(e.alpha??0,e.beta,e.gamma),angle=screen.orientation?.angle??window.orientation??0;
  if(!base||base.angle!==angle){
    base={...m,angle};
    if(reading){
      clearTimeout(timeout);reading=false;root.dataset.tilt='on';buttons();note('Tilt on · Gently move your phone')
    }
  }
  const roll=dot(m.right,base.up),dx=dot(m.normal,base.right),dy=-dot(m.normal,base.up);
  const a=angle*rad;
  tx=scale(dx*Math.cos(a)-dy*Math.sin(a)-.7*roll);
  ty=scale(dx*Math.sin(a)+dy*Math.cos(a));
  schedule()
}
function listen(){
  if(!enabled||document.hidden)return;
  window.addEventListener('deviceorientation',sense,{passive:true});
  clearTimeout(timeout);
  if(reading)timeout=setTimeout(()=>off('No motion detected. Try your phone’s browser and check sensor access.'),5000)
}
async function toggle(){
  if(enabled||reading)return off('Phone tilt off');
  if(blocked())return note('Motion is paused. Check your device or portfolio motion settings.');
  const D=window.DeviceOrientationEvent;
  if(!D)return note('Phone tilt unavailable here. Swipe to browse instead.');
  const id=++token;reading=true;buttons();
  try{
    const result=typeof D.requestPermission==='function'?await D.requestPermission():'granted';
    if(id!==token)return;
    if(result!=='granted')return off('Motion access is off. You can still swipe.');
    enabled=true;listen()
  }catch{if(id===token)off('Motion unavailable. Try your phone’s browser.')}
}
for(const selector of ['.cue','.tour-nav','#feedback .fb-controls','.eb-card-wrap']){
  const host=$(selector);if(!host)continue;
  const b=document.createElement('button');b.type='button';b.className='tilt-switch';b.onclick=toggle;
  if(selector==='#feedback .fb-controls')host.after(b);else host.append(b);
  controls.push(b)
}
buttons();
const io=new IntersectionObserver(items=>{
  for(const {target,isIntersecting} of items){
    if(isIntersecting)targets.add(target);else{targets.delete(target);clear(target)}
  }schedule()
});
const seen=new WeakSet();
function discover(){
  document.querySelectorAll('.portrait-set,.fb-deck,.eb-card,.frames,.poster-deck,.plate,.pick').forEach(el=>{
    if(!seen.has(el)){seen.add(el);io.observe(el)}
  })
}
discover();const tour=$('#tour');
if(tour)new MutationObserver(discover).observe(tour,{childList:true});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTimeout(timeout);window.removeEventListener('deviceorientation',sense);center()}
  else listen()
});
function check(){if((reading||enabled)&&(blocked()||!mobile.matches))off()}
mobile.addEventListener('change',check);reduced.addEventListener('change',check);
new MutationObserver(check).observe(root,{attributeFilter:['class']});
window.addEventListener('pagehide',()=>off());
})();