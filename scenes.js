(() => {
'use strict';
const q=s=>document.querySelector(s), root=document.documentElement;
const portrait=q('.portrait-set'), home=q('.opening'), end=q('#contact'), totals=q('#totals');
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const clamp=x=>Math.min(1,Math.max(0,x));
let motion=false, rail, cinema, figures=[], frame=0, pointer, currentLabel='', played=false, counterFrame=0;
const label=document.createElement('span');
label.className='lens-label';label.setAttribute('aria-hidden','true');document.body.append(label);
function hide(){label.hidden=true;currentLabel=''}
hide();
function reset(){hide();pointer=null;portrait.style.removeProperty('--px');portrait.style.removeProperty('--py')}
function follow(){
  frame=0;if(!pointer||!motion)return;
  const {x,y,action}=pointer;
  if(home.getBoundingClientRect().bottom>0){
    portrait.style.setProperty('--px',(2*x/innerWidth-1).toFixed(3));
    portrait.style.setProperty('--py',(2*y/innerHeight-1).toFixed(3));
  }
  if(!action)return hide();
  if(action!==currentLabel){label.textContent=action;currentLabel=action}
  label.hidden=false;
  label.style.transform='translate3d('+Math.round(x+(x>innerWidth-124?-108:17))+'px,'+Math.round(y+(y>innerHeight-60?-48:18))+'px,0)';
}
document.addEventListener('pointermove',e=>{
  if(!motion||!fine.matches||e.pointerType!=='mouse'||e.buttons)return hide();
  const target=e.target.closest('a,button');
  let action='';
  if(target){
    if(target.matches('.project-card,.pick'))action=target.querySelector('.project-play:not(.image-arrow)')||target.classList.contains('can-preview')?'Play':'View';
    else if(target.matches('.play-film'))action='Play';
    else if(target.matches('.poster,.plate'))action='View';
    else if(target.matches('.talk,#brief,.contact-email,#copy-email'))action='Connect';
    else if(target.matches('.watch,.browse,.film-tile,.filter,#show-more'))action='Explore';
  }
  pointer={x:e.clientX,y:e.clientY,action};
  if(!frame)frame=requestAnimationFrame(follow)
},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)reset()});
for(const event of ['blur','scroll','pointerdown','keydown'])window.addEventListener(event,reset,{passive:true});
const observer='IntersectionObserver' in window?new IntersectionObserver(items=>{
  for(const item of items)if(item.isIntersecting){
    item.target.classList.add('on-stage');
    if(item.target===totals)countUp();
    observer.unobserve(item.target)
  }
},{threshold:.08}):null;
function reveal(node){
  if(!node)return;
  if(!observer){node.classList.add('on-stage');return}
  observer.observe(node)
}
function title(node){
  if(!node||node.dataset.kinetic)return;
  node.dataset.kinetic='true';
  let index=0;
  for(const part of [...node.childNodes]){
    if(part.nodeType!==3)continue;
    const words=part.textContent.split(/(\s+)/).map(word=>{
      if(!word.trim())return word;
      const span=document.createElement('span');
      span.className='kinetic';span.textContent=word;span.style.setProperty('--beat',index++);return span
    });part.replaceWith(...words)
  }
  reveal(node)
}
function countUp(){
  if(played||!figures.length)return;
  played=true;
  const start=performance.now();
  function tick(t){
    const progress=motion?clamp((t-start)/1250):1;
    for(const [node,n] of figures)node.textContent=Math.round(n*(1-(1-progress)**3));
    if(progress<1)counterFrame=requestAnimationFrame(tick)
  }
  tick(start)
}
function mount(projects,track,stage){
  rail=track;cinema=stage;
  rail?.addEventListener('scroll',()=>draw(innerHeight,motion),{passive:true});
  document.querySelectorAll('.chapter-top h2').forEach(title);
  const stats=[['Public projects',projects.length],['Video entries',projects.filter(p=>['video','youtube'].includes(p.type)).length],['Design entries',projects.filter(p=>p.category==='Graphic Design').length],['Photo collections',projects.filter(p=>p.category==='Photography').length]];
  cancelAnimationFrame(counterFrame);figures=[];played=false;totals.replaceChildren();
  for(const [name,n] of stats){
    const group=document.createElement('div'),term=document.createElement('dt'),value=document.createElement('dd'),num=document.createElement('span');
    term.textContent=name;value.setAttribute('aria-label',String(n));num.setAttribute('aria-hidden','true');num.textContent=n;
    value.append(num);group.append(term,value);totals.append(group);figures.push([num,n])
  }
  reveal(totals);
}
function setMotion(enabled){
  if(motion===enabled)return;
  motion=enabled;
  if(!motion)reset()
}
function draw(h,enabled){
  const r=end.getBoundingClientRect();
  if(!enabled||r.top<h)end.style.setProperty('--darken',enabled?clamp((h-r.top)/(h*.58)):1);
  if(cinema){
    const c=cinema.getBoundingClientRect();
    if(!enabled||c.bottom>=0&&c.top<h)cinema.style.setProperty('--approach',enabled?clamp((c.top-75)/(h*.96)):0)
  }
  if(rail){
    const b=rail.getBoundingClientRect();
    if(!enabled||b.bottom>=0&&b.top<h){
      const distances=Array.from(rail.children,plate=>{
        const p=plate.getBoundingClientRect();
        return enabled?Math.max(-1,Math.min(1,(p.left+p.width/2-innerWidth/2)/innerWidth*1.6)):0
      });
      distances.forEach((d,i)=>{
        const card=rail.children[i];
        card.style.setProperty('--away',Math.abs(d).toFixed(3));card.style.setProperty('--tilt',d.toFixed(3));
      })
    }
  }
}
document.querySelectorAll('#services-heading,#picks-title,#catalog-heading').forEach(title);
reveal(end);reveal(q('.tools'));
window.scenes={mount,draw,setMotion};
})();