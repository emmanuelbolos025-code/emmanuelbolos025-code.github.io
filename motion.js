(() => {
  'use strict';
  const root=document.documentElement;
  const intro=document.querySelector('#portfolio-intro');
  const skip=document.querySelector('#intro-skip');
  const footer=document.querySelector('.page-footer');
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  const onPublicPage=true;
  let paused=false,closeTimer,exitTimer,revealTimer,startedAt=0,returnFocus=null;
  try{paused=localStorage.getItem('eb-background-paused')==='true';}catch{}
  const controls=document.createElement('div');controls.className='motion-controls';
  const replay=document.createElement('button');replay.type='button';replay.className='motion-control';replay.textContent='Replay intro ↺';
  const motion=document.createElement('button');motion.type='button';motion.className='motion-control';
  const topMotion=document.createElement('button');topMotion.type='button';topMotion.className='motion-control hero-motion-control';
  const edition=document.querySelector('.edition');
  if(edition){const meta=document.createElement('div');meta.className='hero-meta';edition.before(meta);meta.append(edition,topMotion);}
  controls.append(replay,motion);footer?.append(controls);
  if(!onPublicPage)replay.hidden=true;
  function updateMotion(){
    const off=paused||reduce.matches;
    root.classList.toggle('motion-paused',off);
    for(const button of [motion,topMotion]){
      button.setAttribute('aria-pressed',String(off));button.disabled=reduce.matches;
      button.setAttribute('aria-label',reduce.matches?'Background motion is off to match your device preference':paused?'Resume background motion':'Pause background motion');
      button.title=reduce.matches?'Motion is off to match your device preference':'';
    }
    motion.textContent=reduce.matches?'Motion off · device preference':paused?'Resume background motion ▷':'Pause background motion Ⅱ';
    topMotion.textContent=reduce.matches?'Motion off · device setting':paused?'Background paused ▷':'Background moving Ⅱ';
  }
  for(const button of [motion,topMotion])button.addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('eb-background-paused',String(paused));}catch{}updateMotion();});
  function cleanup(){
    clearTimeout(closeTimer);clearTimeout(exitTimer);
    root.classList.remove('intro-pending');document.body.classList.remove('intro-active');
    intro.classList.remove('is-leaving');
  }
  function closeIntro(){
    const wasOpen=intro.open;
    cleanup();if(wasOpen)intro.close();
    if(wasOpen){
      document.body.classList.add('portfolio-entering');
      clearTimeout(revealTimer);revealTimer=setTimeout(()=>document.body.classList.remove('portfolio-entering'),950);
      const target=returnFocus?.isConnected?returnFocus:document.querySelector('#work-heading');
      if(target){if(!returnFocus&&!target.hasAttribute('tabindex'))target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}
    }
  }
  function finish(immediate=false){
    clearTimeout(closeTimer);
    if(!intro.open){cleanup();return;}
    if(immediate||reduce.matches){closeIntro();return;}
    if(intro.classList.contains('is-leaving'))return;
    root.classList.remove('intro-pending');
    intro.classList.add('is-leaving');
    exitTimer=setTimeout(closeIntro,650);
  }
  function start(manual=false){
    if(!onPublicPage||intro.open||typeof intro.showModal!=='function'){root.classList.remove('intro-pending');return;}
    if(!manual&&(reduce.matches||location.hash)){root.classList.remove('intro-pending');return;}
    returnFocus=manual?document.activeElement:null;
    cleanup();
    document.body.classList.remove('portfolio-entering');document.body.classList.add('intro-active');
    skip.firstChild.textContent=reduce.matches?'Enter portfolio ':'Skip intro ';
    try{intro.showModal();skip.focus({preventScroll:true});}catch{cleanup();return;}
    try{sessionStorage.setItem('eb-intro-v1','seen');}catch{}
    startedAt=Date.now();closeTimer=setTimeout(()=>finish(),3100);
  }
  skip?.addEventListener('click',()=>finish(true));
  intro?.addEventListener('cancel',event=>{event.preventDefault();finish(true);});
  intro?.addEventListener('close',()=>{if(!intro.open)cleanup();});
  replay.addEventListener('click',()=>start(true));
  reduce.addEventListener('change',()=>{updateMotion();if(reduce.matches)finish(true);});
  document.addEventListener('visibilitychange',()=>{
    root.classList.toggle('page-inactive',document.hidden);
    if(!document.hidden&&intro.open&&Date.now()-startedAt>=3100)finish(true);
  });
  window.addEventListener('pagehide',()=>{finish(true);clearTimeout(revealTimer);document.body.classList.remove('portfolio-entering');});
  window.addEventListener('pageshow',()=>{root.classList.toggle('page-inactive',document.hidden);updateMotion();});
  updateMotion();
  root.classList.toggle('page-inactive',document.hidden);
  if(root.classList.contains('intro-pending'))start();
})();
