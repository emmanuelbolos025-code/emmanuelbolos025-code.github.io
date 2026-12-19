(() => {
  const card=document.querySelector('.eb-card');
  if(!card)return;
  const info=document.getElementById('eb-info');
  const reset=()=>{for(const key of ['--rx','--ry','--sx','--sy'])card.style.removeProperty(key)};
  card.addEventListener('click',()=>{
    const back=card.getAttribute('aria-pressed')!=='true';
    card.setAttribute('aria-pressed',String(back));
    info.textContent=back?'Tap to see the front':'Tap the card to flip';
    reset()
  });
  card.addEventListener('pointermove',e=>{
    if(card.getAttribute('aria-pressed')==='true'||e.pointerType!=='mouse'||!document.documentElement.classList.contains('scrolling'))return;
    const r=card.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
    card.style.setProperty('--rx',(0.5-y)*19+'deg');
    card.style.setProperty('--ry',(x-0.5)*23+'deg');
    card.style.setProperty('--sx',x*100+'%');card.style.setProperty('--sy',y*100+'%');
  });
  card.addEventListener('pointerleave',reset);
})();