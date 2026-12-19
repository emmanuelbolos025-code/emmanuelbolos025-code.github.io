(() => {
'use strict';
const section=document.querySelector('#feedback');
if(!section)return;
const toggle=section.querySelector('button');
const rows=Array.from(section.querySelectorAll('.fb-row'),(rail,i)=>({rail,dir:i%2?-1:1,pos:0}));
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let pause=reduce.matches||document.documentElement.classList.contains('motion-paused'),busy=false,visible=false,frame=0,previous=0;
function stop(){cancelAnimationFrame(frame);frame=0;previous=0}
function run(t){
  const delta=Math.min(50,t-(previous||t));previous=t;
  rows.forEach((r,i)=>{
    const max=r.rail.scrollWidth-r.rail.clientWidth;
    if(!max)return;
    r.pos+=r.dir*delta*(.021+i*.002);
    if(r.pos>=max||r.pos<=0){r.pos=Math.max(0,Math.min(max,r.pos));r.dir=r.pos===0?1:-1}
    r.rail.scrollLeft=r.pos;
  });
  frame=requestAnimationFrame(run)
}
function sync(){
  stop();toggle.textContent=pause?'▶  Play carousel':'Ⅱ  Pause carousel';
  toggle.hidden=!rows.some(r=>r.rail.scrollWidth>r.rail.clientWidth);
  if(pause||busy||!visible||document.hidden||toggle.hidden)return;
  rows.forEach(r=>r.pos=r.rail.scrollLeft);frame=requestAnimationFrame(run)
}
toggle.onclick=()=>{pause=!pause;sync()};
rows.forEach(({rail,dir})=>{
  if(dir<0)rail.scrollLeft=rail.scrollWidth;
  rail.onpointerenter=e=>{if(e.pointerType==='mouse'){busy=true;sync()}};
  rail.onpointerleave=()=>{busy=false;sync()};
  rail.onpointerdown=rail.onkeydown=()=>{pause=true;sync()};
  rail.onwheel=e=>{if(e.deltaX){pause=true;sync()}};
  rail.onfocus=()=>{pause=true;sync()};
});
if('IntersectionObserver'in window)new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(section);
else visible=true;
document.addEventListener('visibilitychange',sync);window.addEventListener('resize',sync);
function respect(){if(reduce.matches||document.documentElement.classList.contains('motion-paused')){pause=true;sync()}}
reduce.addEventListener('change',respect);new MutationObserver(respect).observe(document.documentElement,{attributeFilter:['class']});sync()
})();