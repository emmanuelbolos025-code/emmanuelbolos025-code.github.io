(() => {
  'use strict';
  let projects = [];
  let manager = null;
  let catalogLoaded = false;
  const pageSize = 12;
  const categoryName = value => /^(reels|stories\s*(?:&|and)\s*reels)$/i.test(String(value)) ? 'Stories & Reels' : value;
  const projectCategories = p => [...new Set([p.category, ...(Array.isArray(p.categories) ? p.categories : [])].filter(Boolean).map(categoryName))];
  const baseCategories = ['All work', 'Video Editing', 'Stories & Reels', 'AI Video Generation', 'Motion Graphics', 'Graphic Design', 'Photography', 'Video Production'];
  const grid = document.querySelector('#project-grid');
  const filters = document.querySelector('.filters');
  const empty = document.querySelector('#empty-state');
  const more = document.querySelector('#show-more');
  const count = document.querySelector('#project-count');
  const dialog = document.querySelector('#project-dialog');
  const media = document.querySelector('#dialog-media');
  const closeButton = document.querySelector('#dialog-close');
  const search = document.querySelector('#project-search');
  const clearSearch = document.querySelector('#clear-search');
  const resetProjects = document.querySelector('#reset-projects');
  let selected = 'All work';
  let visibleLimit = pageSize;
  let query = '';
  let opener = null;
  let hls = null;
  let activeVideo = null;
  let activeGallery = null;
  const matches = (p, category) => category === 'All work' || projectCategories(p).includes(category);
  const normalized = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const searchableText = project => normalized([project.title, project.description, project.year, ...projectCategories(project), project.format].filter(Boolean).join(' '));
  const scopedProjects = () => manager ? manager.visibleProjects() : projects;
  const matchedProjects = () => {
    const terms = normalized(query).trim().split(/\s+/).filter(Boolean);
    return scopedProjects().filter(p => matches(p, selected) && terms.every(term => searchableText(p).includes(term)));
  };
  const durationText = value => {
    if (!value) return '';
    if (typeof value === 'string') {
      if (!/^\d+(?:\.\d+)?$/.test(value)) return value;
      value = Number(value);
    }
    if (!Number.isFinite(value) || value < 0) return '';
    const seconds = Math.round(value);
    if (seconds >= 3600) return `${Math.floor(seconds / 3600)}:${String(Math.floor(seconds % 3600 / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  };
  const galleryItems = project => Array.isArray(project.gallery) && project.gallery.some(item => item?.src)
    ? project.gallery.filter(item => item?.src)
    : project.src ? [{src: project.src, thumbnail: project.poster, alt: project.alt, title: project.title}] : [];
  const runtime = project => project.fullDuration ?? project.duration ?? project.variants?.[0]?.duration;
  function element(tag, className, text) {
    const el = document.createElement(tag);
    // Limit casual saving of project media. Public pixels remain accessible.
    if (tag === 'img' || tag === 'video') {
      el.draggable = false;
      el.style.webkitTouchCallout = 'none';
      el.style.userSelect = 'none';
      el.addEventListener('contextmenu', event => event.preventDefault());
      el.addEventListener('dragstart', event => event.preventDefault());
      if (tag === 'video') el.setAttribute('controlslist', 'nodownload');
    }
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  // Public portfolio controls. No account credentials are used by the counters.
  const mast = document.querySelector('.head-actions');
  const publicView = !!mast && !location.pathname.startsWith('/manage') && !location.pathname.includes('owner');
  const counts = new Map();
  const getSaved = (key,session=false)=>{try{return (session?sessionStorage:localStorage).getItem(key)}catch{return null}};
  const save = (key,value,session=false)=>{try{(session?sessionStorage:localStorage).setItem(key,value)}catch{}};
  const countFormat = new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1});
  async function total(key,add=false){
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),10000);
    try{
      const res=await fetch('https://countapi.mileshilliard.com/api/v1/'+(add?'hit':'get')+'/eb025_portfolio_834a_'+key,{
        cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal
      });
      if(!add && res.status===404)return 0;
      if(!res.ok)throw Error('Unavailable');
      const data=await res.json(),value=Number(data.value);
      if(!Number.isSafeInteger(value)||value<0)throw Error('Invalid total');
      return value;
    }finally{clearTimeout(timer)}
  }
  function startStats(){
    const eye=element('span','eb-visits');
    eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.8 12S5.5 4.8 12 4.8 22.2 12 22.2 12 18.5 19.2 12 19.2 1.8 12 1.8 12Z"/><circle cx="12" cy="12" r="3.2"/></svg><span>–</span>';
    eye.title='Portfolio visits';eye.setAttribute('role','img');eye.setAttribute('aria-label',eye.title);
    mast.prepend(eye);
    async function visit(){
      if(document.hidden)return;
      document.removeEventListener('visibilitychange',visit);
      const first=!getSaved('eb-visit-1',true);
      try{
        const n=await total('visits',first);
        save('eb-visit-1','1',true);
        eye.lastChild.textContent=countFormat.format(n);
        eye.title=n.toLocaleString('en')+' portfolio visits';
      }catch{eye.title='Visit count unavailable'}
      eye.setAttribute('aria-label',eye.title);
    }
    document.addEventListener('visibilitychange',visit);visit();
  }
  const watchLikes=typeof IntersectionObserver==='function'?new IntersectionObserver(list=>{
    for(const entry of list)if(entry.isIntersecting){
      watchLikes.unobserve(entry.target);readLikes(entry.target.dataset.heart);
    }
  },{rootMargin:'80px'}):null;
  function paintLikes(id){
    const state=counts.get(id);
    for(const b of document.querySelectorAll('.eb-heart[data-heart="'+CSS.escape(id)+'"]')){
      b.setAttribute('aria-pressed',String(state.liked));
      b.setAttribute('aria-disabled',String(state.liked||!!state.sending));
      b.lastChild.textContent=state.error?'Retry':state.sending?'…':state.n==null?'Like':countFormat.format(state.n);
      b.title=(state.error?'Unable to save. Retry like for ':state.liked?'Liked · ':'Like ')+state.title+(state.n==null?'':' · '+state.n+' likes');
      b.setAttribute('aria-label',b.title);
    }
  }
  async function readLikes(id){
    const state=counts.get(id);
    if(!state||state.reading||state.sending||Date.now()-state.at<60000)return;
    state.reading=true;
    try{
      const n=await total(state.key);
      state.n=Math.max(n,state.n||0);state.at=Date.now();
      paintLikes(id);
    }catch{}finally{state.reading=false}
  }
  function heart(project){
    const id=String(project.id),local='eb-heart:'+id;
    let hash=2166136261;
    for(const c of id)hash=Math.imul(hash^c.charCodeAt(0),16777619);
    if(!counts.has(id))counts.set(id,{key:'like_'+(hash>>>0).toString(36),title:project.title,liked:!!getSaved(local),at:0});
    const state=counts.get(id),b=element('button','eb-heart');
    b.type='button';b.dataset.heart=id;
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 3.4 12.3C-2 6.4 5.5-.8 11 4.5l1 1 1-1C18.5-.8 26 6.4 20.6 12.3Z"/></svg><span aria-live="polite">Like</span>';
    b.addEventListener('click',async()=>{
      if(state.liked||state.sending||getSaved(local)){state.liked=state.liked||!!getSaved(local);paintLikes(id);return}
      state.sending=true;state.error=false;paintLikes(id);
      try{
        state.n=await total(state.key,true);state.at=Date.now();
        state.liked=true;save(local,'1');
      }catch{state.error=true}
      finally{state.sending=false;paintLikes(id)}
    });
    queueMicrotask(()=>{paintLikes(id);if(watchLikes)watchLikes.observe(b);else readLikes(id)});
    return b;
  }
  function withHeart(card,project){
    if(!publicView)return card;
    const wrap=element('div','eb-entry'+(card.classList.contains('featured')?' featured':''));
    wrap.append(card,heart(project));return wrap;
  }
  // Original instrumental. Schedule only a short lookahead so muted tabs stay quiet.
  let filmOpen=false, syncScore=()=>{};
  function startScore(){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    const button=element('button','eb-music');
    button.type='button';
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6m4-10v14m5-17v20m5-16v12m4-9v6"/></svg><span>Sound</span>';
    mast.insertBefore(button,mast.querySelector('#theme-toggle'));
    let ctx,mix,noise,keys,echo,step=0,next=0,timer,stopTimer,engaged=false;
    let enabled=getSaved('eb-sound')!=='off';
    const beat=60/86;
    const chords=[[50,57,61,64,69],[45,56,59,61,64],[52,59,62,66,69],[47,54,57,62,66],[50,57,61,64,66],[49,56,59,64,68],[47,54,57,61,64],[52,56,59,62,66]];
    const melody=[76,73,69,71,73,76,78,76,71,69,66,69,73,71,68,64];
    function init(){
      ctx=new AC();mix=ctx.createGain();mix.gain.value=0;mix.connect(ctx.destination);
      keys=ctx.createBiquadFilter();keys.type='lowpass';keys.frequency.value=2700;keys.connect(mix);
      echo=ctx.createDelay(1);echo.delayTime.value=beat*.75;
      const feedback=ctx.createGain();feedback.gain.value=.24;
      keys.connect(echo);echo.connect(feedback);feedback.connect(echo);feedback.connect(mix);
      noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.25),ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      next=ctx.currentTime+.06;
      ctx.onstatechange=label;
    }
    function note(t,n,d,v,kind='sine',bus=keys){
      const src=ctx.createOscillator(),g=ctx.createGain();
      src.type=kind;src.frequency.value=440*2**((n-69)/12);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.018);
      g.gain.exponentialRampToValueAtTime(.0001,t+d);
      src.connect(g);g.connect(bus);src.start(t);src.stop(t+d+.01);
    }
    function hit(t,kind){
      const g=ctx.createGain(),kick=kind===0,hat=kind===2;
      const src=kick?ctx.createOscillator():ctx.createBufferSource();
      const d=kick?.32:hat?.064:.18;
      if(kick){
        src.frequency.setValueAtTime(132,t);src.frequency.exponentialRampToValueAtTime(47,t+.09);src.connect(g);
      }else{
        src.buffer=noise;const f=ctx.createBiquadFilter();f.type=hat?'highpass':'bandpass';
        f.frequency.value=hat?7400:1700;src.connect(f);f.connect(g);
      }
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(kick?.27:hat?.034:.085,t+.003);
      g.gain.exponentialRampToValueAtTime(.0001,t+d);g.connect(mix);src.start(t);src.stop(t+d);
    }
    function schedule(){
      if(next<ctx.currentTime)next=ctx.currentTime+.04;
      while(next<ctx.currentTime+.38){
        const bar=Math.floor(step/8)%32,i=step%8,c=chords[bar%8],t=next+(i%2?.032:0);
        if(i===0||i===5&&bar%2===1)c.slice(1).forEach((n,j)=>{
          note(t+j*.022,n,i?1.6:3.8,i?.046:.085);
          note(t+j*.022,n+12,.58,.015);
        });
        if(i===0||i===4||i===7&&bar%2===1)note(t,c[0]-12+(i===7?7:0),i===7?.46:1.8,.21,'sine',mix);
        if(bar%8<7||i<4){
          if(i===0||i===5||i===3&&bar%4===2)hit(t,0);
          if(i===2||i===6)hit(t+.014,1);
          if(i%2&&bar%16!==0)hit(t,2);
        }
        if([1,4,7].includes(i)&&bar%4!==3){
          const n=melody[(Math.floor(step/3)+Math.floor(bar/8)*3)%16];
          note(t,n,1.55,.057);note(t,n+12,.34,.012);
        }
        next+=beat/2;step++;
      }
    }
    function label(){
      const on=!!(enabled&&engaged&&ctx?.state==='running'&&!filmOpen&&!document.hidden);
      button.setAttribute('aria-pressed',String(on));
      button.title=on?'Mute background music':'Play background music';
      button.setAttribute('aria-label',button.title);
      button.lastChild.textContent=on?'On':'Sound';
    }
    syncScore=()=>{
      clearTimeout(stopTimer);clearInterval(timer);
      if(engaged&&enabled&&!filmOpen&&!document.hidden){
        try{
          if(!ctx)init();
          ctx.resume().then(label).catch(label);
          mix.gain.cancelScheduledValues(ctx.currentTime);mix.gain.setTargetAtTime(.29,ctx.currentTime,.14);
          schedule();timer=setInterval(schedule,125);
        }catch{enabled=false}
      }else if(ctx){
        mix.gain.cancelScheduledValues(ctx.currentTime);mix.gain.setTargetAtTime(0,ctx.currentTime,.014);
        stopTimer=setTimeout(()=>ctx.suspend().catch(()=>{}),95);
      }
      label();
    };
    button.onclick=()=>{
      enabled=button.getAttribute('aria-pressed')!=='true';engaged=true;
      save('eb-sound',enabled?'on':'off');syncScore();
    };
    function activateSound(e){
      if(!enabled||filmOpen||document.hidden||button.contains(e.target)||e.target.closest('#project-dialog'))return;
      if(engaged&&ctx?.state==='running')return;
      engaged=true;syncScore();
    }
    document.addEventListener('click',activateSound);
    document.addEventListener('touchend',activateSound,{passive:true});
    document.addEventListener('keydown',e=>{if(['ArrowDown','PageDown',' '].includes(e.key))activateSound(e)});
    document.addEventListener('visibilitychange',syncScore);
    window.addEventListener('pagehide',()=>{clearInterval(timer);ctx?.suspend().catch(()=>{})});
    window.addEventListener('pageshow',syncScore);
    label();
  }
  if(publicView){
    const style=element('style');
    style.textContent=`
    .eb-entry{position:relative;min-width:0}
    .eb-entry>.project-card{height:100%}
    @media(min-width:901px){.eb-entry.featured+.eb-entry .project-media{height:300px}}
    @media(min-width:1600px){.eb-entry.featured+.eb-entry .project-media{height:360px}}
    @media(max-height:780px) and (min-width:901px){.eb-entry.featured+.eb-entry .project-media{height:250px}}
    @media(max-width:1150px) and (min-width:901px){.eb-entry.featured+.eb-entry .project-media{height:280px}}
    .eb-entry>.pick{width:100%}
    .eb-entry:last-child>.pick figure img{object-fit:contain}
    .project-grid>.eb-entry.featured{grid-column:span 2}
    .eb-entry .project-tag{max-width:calc(100% - 106px);white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
    .eb-heart,.eb-visits,.head-actions .eb-music{display:inline-flex;align-items:center;justify-content:center;gap:6px;line-height:1.2;font-family:inherit;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    .eb-heart,.head-actions .eb-music{min-height:38px;width:auto;padding:0 12px;border-radius:99px;border:1px solid var(--line);transition:color .2s,background .2s}
    .eb-heart{background:#080a0bed;border-color:#ffffff42;color:#fff;cursor:pointer;box-shadow:0 2px 10px #0002}
    .eb-entry>.eb-heart{position:absolute;top:10px;right:10px;z-index:3}
    .dialog-details>.eb-heart{float:right;margin:0 0 10px 12px}
    .eb-heart svg,.head-actions .eb-music svg,.head-actions .eb-visits svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.8}
    .head-actions .eb-visits svg{width:20px;height:20px}
    .eb-visits{color:var(--ink);padding:0 3px}
    .head-actions .eb-music{color:var(--ink);background:transparent}
    .head-actions .eb-music[aria-pressed=true],.eb-heart[aria-pressed=true]{background:var(--lime,#c0fb60);color:#101608;border-color:transparent}
    .eb-heart[aria-pressed=true] svg{fill:currentColor}
    .eb-heart[aria-disabled=true]{cursor:default}
    .eb-heart:hover,.head-actions .eb-music:hover{border-color:var(--accent)}
    .eb-heart:focus-visible,.eb-music:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
    @media(prefers-reduced-motion:no-preference){
      .eb-music[aria-pressed=true] svg{animation:eb-volume 1.4s ease-in-out infinite;transform-origin:center}
      .eb-heart[aria-pressed=true] svg{animation:eb-pulse .34s ease-out}
      @keyframes eb-volume{0%,100%{transform:scaleY(.64)}50%{transform:scaleY(1)}}
      @keyframes eb-pulse{50%{transform:scale(1.3)}}
    }
    @media(max-width:1180px){
      .head-actions{gap:5px}.mast .tour-nav{gap:13px}
      .eb-music span{display:none}.head-actions .eb-music{padding:0;width:38px}
    }
    @media(min-width:761px) and (max-width:1050px){.mast .tour-nav a:nth-child(-n+2){display:none}}
    @media(max-width:760px){
      .mast .head-actions{gap:3px}.mast .chapters{padding:7px;margin-right:3px}
      .eb-visits{gap:3px;font-size:11px}.head-actions .eb-visits svg{width:16px}
      .head-actions .talk{padding:9px 10px;gap:4px}
    }
    @media(max-width:385px){.head-actions .talk span{display:none}.mast{padding-inline:10px}.mast .chapters{padding-inline:3px}}
    @media(max-width:345px){.mast .head-actions{gap:0}.mast .monogram{width:32px}.mast .chapters span{display:none}}
    @media(max-width:640px){.project-grid>.eb-entry.featured{grid-column:1/-1}}
    `;
    document.head.append(style);startStats();startScore();
  }
  function renderFilters() {
    filters.replaceChildren();
    const categories = [...new Set([...baseCategories, ...scopedProjects().flatMap(projectCategories)])];
    categories.forEach(category => {
    const button = element('button', 'filter');
    button.type = 'button';
    button.dataset.category = category;
    button.setAttribute('aria-pressed', String(category === selected));
    button.append(document.createTextNode(category));
    const total = scopedProjects().filter(p => matches(p, category)).length;
    if (total) button.append(element('span', 'filter-count', String(total)));
    button.addEventListener('click', () => {
      selected = category;
      visibleLimit = pageSize;
      render();
    });
    filters.append(button);
    });
  }
  function createCard(project, index) {
    const featured = selected === 'All work' && index === 0;
    const isVideo = project.type === 'video' || project.type === 'youtube';
    const gallery = isVideo ? [] : galleryItems(project);
    const card = element('button', 'project-card' + (featured ? ' featured' : '') + (!isVideo && project.category !== 'Photography' ? ' is-design' : ''));
    card.type = 'button';
    card.setAttribute('aria-label', `${isVideo ? 'Watch' : 'View'} ${project.title}${gallery.length > 1 ? `, ${gallery.length} images` : ''}`);
    const visual = element('div', 'project-media');
    const thumbnail = project.poster || gallery[0]?.thumbnail || gallery[0]?.src || project.variants?.[0]?.poster;
    if (thumbnail) {
      const image = element('img');
      image.src = thumbnail;
      image.alt = project.alt || gallery[0]?.alt || project.title;
      image.loading = 'lazy';
      image.decoding = 'async';
      visual.append(image);
    }
    visual.append(element('span', 'media-overlay'));
    const badge = project.tag || (featured ? (isVideo ? 'Featured film' : 'Featured project') : project.category);
    visual.append(element('span', 'project-tag', badge));
    const play = element('span', isVideo ? 'project-play' : 'project-play image-arrow');
    play.setAttribute('aria-hidden', 'true');
    if (isVideo) play.innerHTML = '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11L13 8Z"/></svg>';
    else play.textContent = '↗';
    visual.append(play);
    const duration = durationText(runtime(project));
    if (duration && isVideo) visual.append(element('span', 'project-duration', duration));
    if (gallery.length > 1) visual.append(element('span', 'project-image-count', `${gallery.length} images`));
    const info = element('div', 'project-info');
    const kicker = element('div', 'project-kicker');
    kicker.append(element('span', '', project.category), element('span', '', project.year || ''));
    info.append(kicker, element('h3', '', project.title), element('p', '', project.description || ''));
    card.append(visual, info);
    if(window.glimpse?.eligible(project))window.glimpse.bind(card,()=>project);
    card.addEventListener('click', () => openProject(project, card));
    return manager ? manager.decorateCard(project, card, featured) : withHeart(card,project);
  }
  function updateResults(matched) {
    const shown = Math.min(visibleLimit, matched.length);
    grid.hidden = matched.length === 0;
    empty.hidden = matched.length !== 0;
    if (!matched.length) {
      empty.querySelector('h3').textContent = query.trim() ? 'No projects match your search.' : manager?.isHiddenView() ? 'Nothing in HIDED yet.' : 'More stories are on the way.';
      empty.querySelector('p:not(.eyebrow)').textContent = query.trim() ? 'Try another title, topic, or category, or explore all the work.' : manager?.isHiddenView() ? 'Use the × on a public project to keep it here privately. Press ✓ whenever you want to make it public again.' : 'Explore another category to see more of the portfolio.';
    }
    more.hidden = shown >= matched.length;
    more.textContent = `Load ${Math.min(pageSize, matched.length - shown)} more projects ↓`;
    count.textContent = `Showing ${shown} of ${matched.length} ${matched.length === 1 ? 'project' : 'projects'}${selected === 'All work' ? '' : ` in ${selected}`}${query.trim() ? ` matching “${query.trim()}”` : ''}.`;
    if (clearSearch) clearSearch.hidden = !query;
  }
  function render() {
    if (!catalogLoaded) return;
    const matched = matchedProjects();
    window.glimpse?.stop();
    grid.replaceChildren(...matched.slice(0, visibleLimit).map(createCard));
    filters.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.category === selected)));
    updateResults(matched);
  }
  async function api(path, options = {}) {
    const result = await fetch(path, {credentials:'same-origin', cache:'no-store', ...options});
    const data = await result.json().catch(() => ({}));
    if (!result.ok) {
      const error = new Error(data.error || 'This could not be saved. Please try again.');
      error.status = result.status;
      throw error;
    }
    return data;
  }
  function refreshProjects(next) {
    projects = next;
    manager?.updateCounts();
    renderFilters();
    render();
  }
  function resetView() {
    selected = 'All work';
    query = '';
    search.value = '';
    visibleLimit = pageSize;
    renderFilters();
    render();
  }
  async function loadCatalog() {
    count.textContent = 'Loading projects…';
    more.hidden = true;
    empty.hidden = true;
    grid.setAttribute('aria-busy', 'true');
    document.querySelector('#catalog-error')?.remove();
    try {
      const data = await api('./projects.json');
      projects = data.projects;
      try { window.mountTour?.(projects,openProject); } catch (err) { console.error('Showcase unavailable', err); }
      catalogLoaded = true;
      renderFilters();
      render();
      highlights();
      linkedProject();
      if(['#services','#work','#feedback','#contact','#selected','#cinema','#photographs','#designs'].includes(location.hash))document.querySelector(location.hash)?.scrollIntoView({behavior:'instant'});
    } catch (error) {
      count.textContent = 'Projects could not load.';
      const notice = element('div', 'catalog-error');
      notice.id = 'catalog-error';
      notice.setAttribute('role', 'alert');
      notice.append(element('p', '', error.status === 401 || error.status === 403 ? 'Your sign-in has changed. Open the project manager to sign in again.' : 'Please check your connection and try again.'));
      const retry = element('button', 'button secondary', 'Try again');
      retry.type = 'button';
      retry.addEventListener('click', loadCatalog);
      notice.append(retry);
      count.after(notice);
    } finally {
      grid.removeAttribute('aria-busy');
      document.querySelector('#manager-loading')?.remove();
    }
  }
  more.addEventListener('click', () => {
    const matched = matchedProjects();
    const previousLimit = visibleLimit;
    visibleLimit += pageSize;
    matched.slice(previousLimit, visibleLimit).forEach((project, index) => grid.append(createCard(project, previousLimit + index)));
    updateResults(matched);
    const next = grid.querySelectorAll('.project-card')[previousLimit];
    if (next) next.focus({preventScroll: true});
  });
  search?.addEventListener('input', () => {
    query = search.value;
    visibleLimit = pageSize;
    render();
  });
  search?.closest('form')?.addEventListener('submit', event => event.preventDefault());
  clearSearch?.addEventListener('click', () => {
    query = '';
    search.value = '';
    visibleLimit = pageSize;
    render();
    search.focus();
  });
  resetProjects?.addEventListener('click', () => {
    query = '';
    selected = 'All work';
    visibleLimit = pageSize;
    if (search) search.value = '';
    render();
    search?.focus();
  });
  function stopVideo() {
    if (hls) { hls.destroy(); hls = null; }
    if (activeVideo) {
      activeVideo.pause();
      activeVideo.removeAttribute('src');
      activeVideo.load();
      activeVideo = null;
    }
  }
  function setMeta(project, extra, duration) {
    document.querySelector('#dialog-meta').textContent = [project.year, extra, durationText(duration)].filter(Boolean).join(' · ');
  }
  function showGallery(project) {
    const items = galleryItems(project);
    const wrapper = element('div', 'gallery-content');
    const stage = element('div', 'gallery-stage');
    stage.tabIndex = 0;
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', `${project.title} image gallery${items.length > 1 ? '. Use left and right arrow keys to change images.' : ''}`);
    const image = element('img');
    const caption = element('p', 'gallery-caption');
    const position = element('span', 'gallery-position');
    position.setAttribute('aria-live', 'polite');
    position.setAttribute('aria-atomic', 'true');
    const controls = element('div', 'gallery-controls');
    const previous = element('button', 'gallery-prev', '← Previous');
    const next = element('button', 'gallery-next', 'Next →');
    previous.type = next.type = 'button';
    previous.setAttribute('aria-label', 'Previous image');
    next.setAttribute('aria-label', 'Next image');
    const thumbnails = element('div', 'gallery-thumbnails');
    thumbnails.setAttribute('role', 'group');
    thumbnails.setAttribute('aria-label', 'Choose a gallery image');
    let currentIndex = 0;
    const thumbButtons = items.map((item, index) => {
      const button = element('button', 'gallery-thumbnail');
      button.type = 'button';
      button.setAttribute('aria-label', `View image ${index + 1}${item.title ? `: ${item.title}` : ''}`);
      const thumbnail = element('img');
      thumbnail.src = item.thumbnail || item.src;
      thumbnail.alt = '';
      thumbnail.loading = 'lazy';
      button.append(thumbnail);
      button.addEventListener('click', () => changeImage(index));
      thumbnails.append(button);
      return button;
    });
    function changeImage(index) {
      if (index < 0 || index >= items.length) return;
      currentIndex = index;
      const item = items[index];
      image.src = item.src;
      image.alt = item.alt || item.title || `${project.title}, image ${index + 1}`;
      caption.textContent = item.title || '';
      caption.hidden = !item.title;
      position.textContent = `${index + 1} / ${items.length}`;
      previous.disabled = index === 0;
      next.disabled = index === items.length - 1;
      thumbButtons.forEach((button, i) => button.setAttribute('aria-current', String(i === index)));
    }
    previous.addEventListener('click', () => changeImage(currentIndex - 1));
    next.addEventListener('click', () => changeImage(currentIndex + 1));
    activeGallery = {step: direction => changeImage(currentIndex + direction)};
    let start;
    stage.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
    stage.addEventListener('touchcancel',()=>{start=null});
    stage.addEventListener('touchend',e=>{
      if(!start)return;
      const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
      start=null;if(Math.abs(dx)>42&&Math.abs(dx)>1.6*Math.abs(dy))changeImage(currentIndex+(dx<0?1:-1));
    },{passive:true});
    stage.append(image);
    controls.append(previous, position, next);
    controls.hidden = thumbnails.hidden = items.length < 2;
    wrapper.append(stage, caption, controls, thumbnails);
    media.append(wrapper);
    setMeta(project, `${items.length} ${items.length === 1 ? 'image' : 'images'}`);
    if (items.length) changeImage(0);
    else caption.textContent = 'This image is currently unavailable.';
  }
  function showVideo(project) {
    const variants = new Map();
    if (project.src) variants.set(project.src, {title: 'Main version', src: project.src, duration: runtime(project), poster: project.poster, format: project.format});
    (Array.isArray(project.variants) ? project.variants : []).filter(v => v?.src).forEach(variant => variants.set(variant.src, {...variants.get(variant.src), ...variant}));
    const versions = [...variants.values()];
    const wrapper = element('div', 'video-content');
    const versionControls = element('div', 'video-variants');
    const label = element('label', '', 'Video version');
    label.htmlFor = 'video-variant';
    const select = element('select');
    select.id = 'video-variant';
    versions.forEach((version, index) => {
      const option = element('option', '', [version.title || `Version ${index + 1}`, durationText(version.duration)].filter(Boolean).join(' · '));
      option.value = String(index);
      select.append(option);
    });
    versionControls.append(label, select);
    versionControls.hidden = versions.length < 2;
    const video = element('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label', project.title);
    video.append(document.createTextNode('Your browser does not support this video.'));
    const status = element('p', 'video-status');
    status.setAttribute('role', 'status');
    status.hidden = true;
    wrapper.append(versionControls, video, status);
    media.append(wrapper);
    function loadVersion(index) {
      const version = versions[index];
      stopVideo();
      status.hidden = true;
      if (!version) {
        status.textContent = 'This video is currently unavailable.';
        status.hidden = false;
        return;
      }
      activeVideo = video;
      video.poster = version.poster || project.poster || '';
      const isHls = version.format === 'hls' || /\.m3u8(?:[?#]|$)/i.test(version.src);
      setMeta(project, versions.length > 1 ? version.title : '', version.duration ?? runtime(project));
      if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = version.src;
      } else if (window.Hls?.isSupported()) {
        const player = new window.Hls();
        hls = player;
        player.on(window.Hls.Events.ERROR, (_event, error) => {
          if (error.fatal && hls === player) {
            status.textContent = 'This stream could not play here. Try a different browser.';
            status.hidden = false;
          }
        });
        player.loadSource(version.src);
        player.attachMedia(video);
      } else {
        status.textContent = 'Streaming playback is unavailable in this browser. Try a different browser.';
        status.hidden = false;
      }
    }
    video.addEventListener('error', () => {
      if (activeVideo !== video) return;
      status.textContent = 'This stream could not play here. Try a different browser.';
      status.hidden = false;
    });
    select.addEventListener('change', () => loadVersion(Number(select.value)));
    loadVersion(0);
  }
  const linkButton=document.querySelector('#copy-project');
  const email=document.querySelector('.contact-email').getAttribute('href').slice(7);
  const urlFor=p=>location.origin+location.pathname+'?portfolio=4#project='+encodeURIComponent(p.id);
  function brief(p){
    const subject=p?'Project inquiry — '+p.category:'Project inquiry';
    const reference=p?'I liked your project '+p.title+' ('+urlFor(p)+').\n\n':'';
    return 'mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent('Hi Emmanuel,\n\n'+reference+'Project idea: \nAudience: \nDeliverables: \nTarget date: \nBudget (optional): \n\nThank you,\n');
  }
  const inquiry=document.querySelector('#brief');if(inquiry)inquiry.href=brief();
  function copyAction(button,value){
    if(!button)return;
    const label=button.textContent;
    let timer;
    button.onclick=async()=>{
      const text=value();
      if(!text)return;
      try{
        await navigator.clipboard.writeText(text);
        button.textContent='Copied ✓';
        clearTimeout(timer);
        timer=setTimeout(()=>button.textContent=label,1800);
      }catch{window.prompt('Copy this text',text)}
    };
  }
  let currentProject;
  copyAction(linkButton,()=>currentProject&&urlFor(currentProject));
  copyAction(document.querySelector('#copy-email'),()=>email);
  function highlights(){
    const row=document.querySelector('#picks');if(!row)return;
    const groups=['Video Editing','Photography','Graphic Design'];
    const chosen=groups.map((category,i)=>{
      const entries=projects.filter(p=>p.category===category&&(p.poster||p.src));
      return entries.find(p=>[/PCS Event Highlights/i,/Community Portraits/i,/Hospital Profile/i][i].test(p.title))||entries[0];
    }).filter(Boolean);
    for(const p of chosen){
      const card=element('button','pick'),frame=element('figure'),image=element('img');
      card.type='button';
      image.alt='';image.loading='lazy';image.decoding='async';
      const src=p.type==='image'?p.src||p.poster:p.poster;
      if(!src)continue;
      image.onerror=()=>{image.onerror=null;image.src=p.poster||src};
      image.src=src.replace('/hqdefault.jpg','/maxresdefault.jpg');
      const info=p.type==='image'?(galleryItems(p).length>1?galleryItems(p).length+' images':'View design'):'▶ '+(durationText(p.duration)||'Watch');
      frame.append(image,element('span','',info));
      card.append(frame,element('small','',p.category+(p.year?'  /  '+p.year:'')),element('strong','',p.title));
      if(window.glimpse?.eligible(p))window.glimpse.bind(card,()=>p);
      card.onclick=()=>openProject(p,card);row.append(withHeart(card,p));
    }
    for(const a of document.querySelectorAll('.discipline')){
      a.onclick=()=>{
        query=search.value='';selected=a.dataset.filter;visibleLimit=pageSize;render();
        filters.scrollLeft=0;
      };
    }
  }
  function linkedProject(){
    if(!location.hash.startsWith('#project=')||dialog.open)return;
    const p=projects.find(p=>location.hash==='#project='+encodeURIComponent(p.id));
    document.querySelector('#work').scrollIntoView({behavior:'instant'});
    if(p)openProject(p,search);
    else count.textContent='Project unavailable. Browse the public collection below.';
  }
  window.addEventListener('hashchange',()=>{if(catalogLoaded)linkedProject()});
  function openProject(project, trigger) {
    window.glimpse?.stop();
    currentProject=project;
    if(publicView){
      filmOpen=project.type==='video'||project.type==='youtube';
      syncScore();
      const details=dialog.querySelector('.dialog-details');
      details.querySelector('.eb-heart')?.remove();
      details.prepend(heart(project));
    }
    if(linkButton)linkButton.textContent='Copy link';
    const ask=document.querySelector('#ask');if(ask)ask.href=brief(project);
    opener = trigger;
    stopVideo();
    activeGallery = null;
    document.querySelector('#dialog-title').textContent = project.title;
    document.querySelector('#dialog-category').textContent = project.category;
    document.querySelector('#dialog-description').textContent = project.description || '';
    setMeta(project, '', runtime(project));
    media.replaceChildren();
    if (project.type === 'youtube') {
      const wrapper = element('div', 'youtube-content');
      const videoId = String(project.videoId || '');
      if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}`;
        iframe.title = project.title;
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        wrapper.append(iframe);
      }
      if (!wrapper.childElementCount) wrapper.append(element('p', '', 'Video temporarily unavailable.'));
      media.append(wrapper);
    } else if (project.type === 'video') {
      showVideo(project);
    } else {
      showGallery(project);
    }
    document.body.classList.add('modal-open');
    dialog.showModal();
    closeButton.focus();
  }
  function cleanupModal() {
    if(currentProject && location.hash==='#project='+encodeURIComponent(currentProject.id))history.replaceState(null,'',location.pathname+'#work');
    currentProject=null;
    stopVideo();
    activeGallery = null;
    const iframe = media.querySelector('iframe');
    if (iframe) iframe.removeAttribute('src');
    media.replaceChildren();
    filmOpen=false;syncScore();
    document.body.classList.remove('modal-open');
    if (opener?.isConnected) opener.focus({preventScroll: true});
  }
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', cleanupModal);
  dialog.addEventListener('keydown', event => {
    if (!activeGallery || !['ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest('input, select, textarea, a, video, [role="slider"], [contenteditable="true"]')) return;
    event.preventDefault();
    activeGallery.step(event.key === 'ArrowRight' ? 1 : -1);
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  const themeButton = document.querySelector('#theme-toggle');
  const themeStorageKey = 'emmanuel-portfolio-theme-v2';
  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#050505' : '#f3faf4';
    const label = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    themeButton.setAttribute('aria-label', label);
    themeButton.title = label;
  }
  try { setTheme(localStorage.getItem(themeStorageKey) === 'light' ? 'light' : 'dark'); } catch { setTheme('dark'); }
  themeButton.addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    try { localStorage.setItem(themeStorageKey, theme); } catch { /* Theme still works without storage. */ }
  });
  const motionButton = document.querySelector('#tools-motion-toggle');
  if (motionButton) {
    motionButton.addEventListener('click', () => {
      const paused = motionButton.closest('.tools').classList.toggle('is-paused');
      motionButton.setAttribute('aria-pressed', String(paused));
      motionButton.setAttribute('aria-label', paused ? 'Resume tools animation' : 'Pause tools animation');
    });
  }
  const navLinks = [...document.querySelectorAll('.site-nav a')];
  function activate(id) { navLinks.forEach(a => { const active = a.hash === `#${id}`; a.classList.toggle('active', active); if (active) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); }); }
  navLinks.forEach(a => a.addEventListener('click', () => activate(a.hash.slice(1))));
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) activate(entry.target.id); }, {rootMargin: '-12% 0px -65% 0px', threshold: 0});
    document.querySelectorAll('main > section').forEach(section => observer.observe(section));
  }
  document.querySelector('#copyright-year').textContent = String(new Date().getFullYear());
  if (location.pathname.replace(/\/$/, '') === '/manage') {
    const loading = element('p', 'manager-loading', 'Opening your private project manager…');
    loading.id = 'manager-loading';
    document.querySelector('.work-toolbar').before(loading);
  }
  loadCatalog();
})();
