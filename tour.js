(() => {
'use strict';
const q=s=>document.querySelector(s), root=document.documentElement, home=q('.opening'), lead=q('.lead'), story=q('.story'), tour=q('#tour'), nav=q('#tour-nav');
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), wide=matchMedia('(min-width:901px) and (min-height:650px)'), pin=matchMedia('(min-width:761px) and (min-height:560px)');
const el=(tag,cls,text)=>{const x=document.createElement(tag);x.className=cls;if(text)x.textContent=text;return x};
const button=(cls,title,action)=>{const b=el('button',cls);b.type='button';b.setAttribute('aria-label',title);b.onclick=action;return b};
const img=(src)=>{const i=el('img','');i.alt='';i.loading='lazy';i.decoding='async';i.src=src;return i};
const clamp=n=>Math.min(1,Math.max(0,n)), ease=n=>n*n*(3-2*n);
let cinema, photos, rail, deck, selectFilm, films=[], active=-1, lastStep=-1, travel=0, ticking=false, motion=true;
const links=[...document.querySelectorAll('.tour-nav a')];
const menu=q('.chapters'), closeMenu=()=>menu.setAttribute('aria-expanded','false');
menu.onclick=()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'));
document.addEventListener('click',e=>{if(!menu.contains(e.target))closeMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.getAttribute('aria-expanded')==='true'){closeMenu();menu.focus()}});
document.addEventListener('focusin',e=>{if(!e.target.closest('.mast'))closeMenu()});
function section(id,no,title){
  const s=el('section','tour-chapter');s.id=id;s.setAttribute('aria-label',title);
  const head=el('div','chapter-top');head.append(el('span','',no),el('h2','',title));
  s.append(head);tour.append(s);return s;
}
window.mountTour=(projects,open)=>{
  tour.replaceChildren();
  const videos=projects.filter(p=>p.type==='youtube'&&p.videoId&&p.poster&&p.category==='Video Editing');
  films=[...new Set([videos[0],videos.find(p=>/robotic/i.test(p.title)),videos.find(p=>/mission/i.test(p.title)),...videos].filter(Boolean))].slice(0,3);
  if(films.length){
    cinema=el('section','tour-chapter');cinema.id='cinema';cinema.setAttribute('aria-label','Video editing');
    const stage=el('div','cinema-window'),frames=el('div','frames'),name=el('h2',''),count=el('output',''),controls=el('div','frame-nav');
    const play=button('play-film magnet','Watch film',()=>open(films[active],play));play.textContent='▶';
    const prev=button('','Previous film',()=>selectFilm(active-1)),next=button('','Next film',()=>selectFilm(active+1));prev.textContent='←'; next.textContent='→';
    films.forEach(p=>{const f=el('div','frame');const image=img(p.poster.replace('/hqdefault.jpg','/maxresdefault.jpg'));
      const fallback=()=>{image.onerror=image.onload=null;image.src=p.poster};
      image.onerror=fallback;image.onload=()=>{if(image.naturalWidth<240)fallback()};
      f.append(image);frames.append(f)});
    const strip=el('div','film-strip');
    films.forEach((p,i)=>{
      const tile=button('film-tile','Select '+p.title,()=>selectFilm(i));
      tile.append(img(p.poster),el('span','',String(i+1).padStart(2,'0')));strip.append(tile);
    });
    controls.append(count,el('div','film-bar'),strip,prev,next);
    prev.hidden=next.hidden=films.length===1;
    stage.append(frames,el('span','chapter-no','04  /  Video editing'),name,play,controls);cinema.append(stage);tour.append(cinema);
    window.glimpse?.bind(play,()=>films[active]);
    selectFilm=index=>{
      window.glimpse?.stop();
      active=(index+films.length)%films.length;
      [...frames.children].forEach((x,i)=>x.classList.toggle('current',i===active));
      [...strip.children].forEach((tile,i)=>tile.setAttribute('aria-pressed',String(i===active)));
      name.textContent=films[active].title;play.setAttribute('aria-label','Watch '+films[active].title);
      count.textContent='0'+(active+1)+' / 0'+films.length
    };selectFilm(0)
  }
  const shots=projects.filter(p=>p.type==='image'&&p.category==='Photography').slice(0,5);
  if(shots.length){
    photos=section('photographs','05 / Photography','Through my lens.');
    const track=el('div','gallery-pin');rail=el('div','rail');
    shots.forEach((p,i)=>{
      const b=button('plate','Open gallery: '+p.title,()=>open(p,b));
      b.append(img(p.src||p.poster),el('span','', '0'+(i+1)+'  /  '+p.title));
      b.onfocus=()=>{if(motion&&pin.matches&&b.matches(':focus-visible')){
        const top=photos.getBoundingClientRect().top+scrollY-q('.mast').offsetHeight;
        const portion=clamp((b.offsetLeft+b.offsetWidth/2-innerWidth/2)/Math.max(1,travel));
        scrollTo({top:top+portion*(photos.offsetHeight-innerHeight+q('.mast').offsetHeight),behavior:'instant'})
      }};rail.append(b)
    });track.append(photos.firstChild,rail);photos.append(track)
  }
  const graphics=projects.filter(p=>p.type==='image'&&p.category==='Graphic Design');
  const posters=[...new Set([...['immunization','malaria','mental health','breastfeeding','hypertension'].map(t=>graphics.find(p=>p.title.toLowerCase().includes(t))),...graphics].filter(Boolean))].slice(0,5);
  if(posters.length){
    const designs=section('designs','06 / Graphic design','Designed to inform.');
    deck=el('div','poster-deck');posters.forEach((p,i)=>{
      const b=button('poster','View design: '+p.title,()=>open(p,b)),j=i-(posters.length-1)/2;
      b.style.setProperty('--i',j);b.style.setProperty('--abs',Math.abs(j));b.append(img(p.src||p.poster));deck.append(b)
    });designs.append(deck)
  }
  window.scenes?.mount(projects,rail,cinema);
  nav.hidden=!tour.firstChild;if(!nav.hidden)nav.href='#'+tour.firstChild.id;
  measure();if(location.hash && ['#selected','#work','#contact','#cinema','#photographs','#designs'].includes(location.hash))q(location.hash)?.scrollIntoView({behavior:'instant'});
};
function update(){
  ticking=false;
  const H=innerHeight,bar=q('.mast').offsetHeight;
  root.style.setProperty('--read',clamp(scrollY/Math.max(1,root.scrollHeight-H)));
  const shifting=motion&&wide.matches;
  const phase=shifting?ease(clamp((-home.getBoundingClientRect().top/H-.04)/.74)):0;
  home.style.setProperty('--phase',phase);
  lead.inert=shifting&&phase>.5;q('.cue').inert=lead.inert;story.inert=shifting&&phase<.5;
  if(cinema&&motion&&pin.matches){
    const r=cinema.getBoundingClientRect(),f=clamp((bar-r.top)/(r.height-H+bar)),step=Math.min(films.length-1,Math.floor(f*films.length));
    cinema.style.setProperty('--film',f);
    if(step!==lastStep){lastStep=step;selectFilm(step)}
  }
  if(photos&&motion&&pin.matches){
    const r=photos.getBoundingClientRect();
    rail.style.setProperty('--slide',(-travel*clamp((bar-r.top)/Math.max(1,r.height-H+bar)))+'px');
  }
  if(deck)deck.style.setProperty('--spread',motion?ease(clamp((H-deck.getBoundingClientRect().top)/(H*.54))):1);
  for(const item of document.querySelectorAll('.reveal')){
    const r=item.getBoundingClientRect();if(r.bottom<-100||r.top>H+100)continue;
    const t=motion?ease(clamp((H-r.top)/(H*.25))):1;
    item.style.opacity=.14+.86*t;item.style.translate='0 '+(1-t)*52+'px'
  }
  window.scenes?.draw(H,motion);
  const current=[...links].reverse().find(a=>!a.hidden&&q(a.hash)?.getBoundingClientRect().top<H*.45);
  for(const a of links)if(a===current)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
}
function request(){if(!ticking){ticking=true;requestAnimationFrame(update)}}
function measure(){
  motion=!reduce.matches&&!root.classList.contains('motion-paused');
  root.classList.toggle('scrolling',motion);
  if(rail){
    const end=rail.lastElementChild;
    travel=Math.max(0,end.offsetLeft+end.offsetWidth+rail.firstElementChild.offsetLeft-rail.clientWidth);
    photos.style.setProperty('--travel',travel+'px');if(motion&&pin.matches)rail.scrollLeft=0;
  }
  window.scenes?.setMotion(motion);
  request()
}
document.querySelectorAll('.service,.section-heading,.tools,.work-toolbar,.contact-heading-row,.contact-email').forEach(x=>x.classList.add('reveal'));
document.addEventListener('pointermove',e=>{
  if(!motion||e.pointerType!=='mouse')return;
  const b=e.target.closest('.magnet');if(!b)return;
  const r=b.getBoundingClientRect();b.style.translate=(e.clientX-r.left-r.width/2)*.12+'px '+(e.clientY-r.top-r.height/2)*.18+'px';
});
document.addEventListener('pointerout',e=>{const b=e.target.closest('.magnet');if(b&&!b.contains(e.relatedTarget))b.style.translate=''});
addEventListener('scroll',request,{passive:true});addEventListener('resize',measure);
new MutationObserver(measure).observe(root,{attributes:true,attributeFilter:['class']});
if(window.ResizeObserver)new ResizeObserver(request).observe(document.body);
reduce.addEventListener('change',measure);measure()
})();