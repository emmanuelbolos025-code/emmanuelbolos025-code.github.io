(() => {
'use strict';
const section=document.querySelector('#feedback');
if(!section)return;
const toggle=section.querySelector('button');
const rows=Array.from(section.querySelectorAll('.fb-row'),(rail,i)=>({rail,dir:i%2?-1:1,pos:0}));
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let pause=reduce.matches||document.documentElement.classList.contains('motion-paused'),busy=false,visible=false,frame=0,previous=0;
const narrow=matchMedia('(max-width:760px)');
const cards=rows.flatMap(r=>[...r.rail.children]);
const deck=document.createElement('div'),nav=document.createElement('div');
deck.className='fb-deck';nav.className='fb-controls';
nav.innerHTML='<button type="button" aria-label="Previous testimonial">←</button><span></span><button type="button" aria-label="Next testimonial">→</button>';
section.append(deck,nav);
let current=0,timer,touch;
function show(step){
  current=(current+step+cards.length)%cards.length;
  cards.forEach((card,i)=>{
    const d=(i-current+cards.length*1.5)%cards.length-cards.length/2;
    card.style.setProperty('--angle',Math.max(-2,Math.min(2,d))*60+'deg');
    card.dataset.depth=Math.min(Math.abs(d),2);
    card.setAttribute('aria-hidden',String(d!==0))
  });
  nav.querySelector('span').textContent=String(current+1).padStart(2,'0')+' / '+cards.length
}
function layout(){
  if(narrow.matches){
    deck.append(...cards);show(0)
  }else{
    cards.forEach((card,i)=>{
      card.removeAttribute('aria-hidden');rows[Math.floor(i/10)].rail.append(card)
    })
  }
  section.classList.toggle('is-ring',narrow.matches);
  busy=false;sync()
}
function manual(step){pause=true;show(step);sync()}
nav.firstChild.onclick=()=>manual(-1);nav.lastChild.onclick=()=>manual(1);
deck.onpointerdown=e=>{
  if(!e.isPrimary)return;
  touch=[e.clientX,e.clientY];deck.setPointerCapture(e.pointerId);pause=true;sync()
};
deck.onpointercancel=()=>touch=null;
deck.onpointerup=e=>{
  if(!touch)return;
  const dx=e.clientX-touch[0],dy=e.clientY-touch[1];touch=null;
  if(Math.abs(dx)>Math.max(28,Math.abs(dy)))manual(dx<0?1:-1)
};
narrow.addEventListener('change',layout);
function stop(){clearInterval(timer);cancelAnimationFrame(frame);frame=0;previous=0}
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
  toggle.hidden=!narrow.matches&&!rows.some(r=>r.rail.scrollWidth>r.rail.clientWidth);
  if(pause||busy||!visible||document.hidden||toggle.hidden)return;
  if(narrow.matches){timer=setInterval(()=>show(1),4400);return}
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
reduce.addEventListener('change',respect);new MutationObserver(respect).observe(document.documentElement,{attributeFilter:['class']});layout()
})();