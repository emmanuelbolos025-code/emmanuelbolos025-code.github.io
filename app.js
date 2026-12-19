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
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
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
    return manager ? manager.decorateCard(project, card, featured) : card;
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
    const videoLink = element('a', 'youtube-fallback', 'Open video ↗');
    videoLink.target = '_blank';
    videoLink.rel = 'noopener noreferrer';
    wrapper.append(versionControls, video, status, videoLink);
    media.append(wrapper);
    function loadVersion(index) {
      const version = versions[index];
      stopVideo();
      status.hidden = true;
      if (!version) {
        status.textContent = 'This video is currently unavailable.';
        status.hidden = false;
        videoLink.hidden = true;
        return;
      }
      activeVideo = video;
      video.poster = version.poster || project.poster || '';
      videoLink.href = version.src;
      const isHls = version.format === 'hls' || /\.m3u8(?:[?#]|$)/i.test(version.src);
      setMeta(project, versions.length > 1 ? version.title : '', version.duration ?? runtime(project));
      if (!isHls || video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = version.src;
      } else if (window.Hls?.isSupported()) {
        const player = new window.Hls();
        hls = player;
        player.on(window.Hls.Events.ERROR, (_event, error) => {
          if (error.fatal && hls === player) {
            status.textContent = 'This stream could not play here. Open the video link in a player that supports HLS, such as VLC.';
            status.hidden = false;
          }
        });
        player.loadSource(version.src);
        player.attachMedia(video);
      } else {
        status.textContent = 'Streaming playback is unavailable in this browser. Try another version or open the video directly.';
        status.hidden = false;
      }
    }
    video.addEventListener('error', () => {
      if (activeVideo !== video) return;
      status.textContent = 'This stream could not play here. Open the video link in a player that supports HLS, such as VLC.';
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
      card.onclick=()=>openProject(p,card);row.append(card);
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
      const youtubeLink = element('a', 'youtube-fallback', 'Watch on YouTube ↗');
      youtubeLink.href = /^[a-zA-Z0-9_-]{11}$/.test(videoId) ? `https://www.youtube.com/watch?v=${videoId}` : project.src;
      youtubeLink.target = '_blank';
      youtubeLink.rel = 'noopener noreferrer';
      wrapper.append(youtubeLink);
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
