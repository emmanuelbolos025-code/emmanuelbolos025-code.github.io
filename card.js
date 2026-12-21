(() => {
  const card=document.querySelector('.eb-card');
  if(!card)return;
  if('IntersectionObserver' in window){
    const spin=new IntersectionObserver(([entry])=>{
      if(entry.intersectionRatio<.72||!matchMedia('(max-width:760px)').matches)return;
      spin.disconnect();
      if(card.getAttribute('aria-pressed')==='false'&&document.documentElement.classList.contains('scrolling'))card.classList.add('spin-once')
    },{threshold:.72});
    spin.observe(card);
    function finish(){spin.disconnect();card.classList.remove('spin-once')}
    for(const event of ['click','pointerdown','animationend','animationcancel'])card.addEventListener(event,finish)
  }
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