(() => {
'use strict';
// Limit previews to the reviewed video IDs. Always resolve cards from the live public catalog.
const approved=new Set('djn4cv lcl5r3 1cmzgrm 182cn0h 8wx0p3 1bqncxl 8do0lr 157xri5 e29yo8 sycwr7 18ucum0 1r42lub rb6t7c mu27nr 4yj2j6 1jyd2l8 soqjzw 1twv5z1 gqi45u 1im5whj 2j9qph nz9ub3 1m35lp6 1hyl3o3 1t8rzwc 1id5h0 ekd2rj wcogq9 yck20q vb7cnk 1jt3qlf 1u60d9a wlp4n6 1rl2ifm j4bs4a e3ilep w7o808 h1izmw 18ddqte 16hbcq1 s0czed 4qyczv eet6g9 1h97izy 18btc8q wi8koz 44xhyq 1l3rgrb k9k4sj yd7l9m 1x7rpvf zldc74 1s3kliq 1u13ngv kjmvuu 1za20p g936wp zwn2b2 rev16x 16th54i 2u41jo k6bkd1 44er3 1xnvcge 13t1llt 1jeavqo ucnzx4 vlrv66 3oybn 1p761yp 179ebyl 1itbzop lldeul 105ekrn 1kgpmq7 1wso63d 1qlxhyx l3m9lp 1dry3ns 1gvmxln 15wh4tt 1bf6uy3 fmhdnu 1r8h8h5 1nhekj6 4mtlys 1xkoiwo mzvr6w 14km38f xlv0ck m823q4 1yvo44e 1jed54r 36qiar 76zpe2 14rm9kn 5a48na kkadwq 1lyodck y8h1va 1iscax3 7e9wjb 51q9k9 1x6phgd eck7ku 1p9glrh 5j5vz5 v2j0j5 w1zzsy 19ovthl klqh0c 110cwwv 3l8bh8 1bg4iuo lozrg1 134o0t8 o7usfq 11h64n8 13r3sqs 1ykrurv 1qltjl2 1gpcbyr 1yi1euj 153p1v8 1dc8pni 1hof9jt 1p9ixu8 rcgy33 196yeyl 9t75xu 1erjk5b 1f12zfo 13ibtax 4ryp8d 192bdex 1bkubyd cklwna kcneu3'.split(' '));
function eligible(p){
  if(p?.type!=='youtube'||!/^[-_A-Za-z0-9]{11}$/.test(p.videoId)||p.videoId==='PQGgir0xpbI')return false;
  let h=2166136261;
  for(const c of p.videoId)h=Math.imul(h^c.charCodeAt(0),16777619);
  return approved.has((h>>>0).toString(36));
}
let active, api;
function ready(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(!api)api=new Promise((resolve,reject)=>{
    const previous=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{resolve(window.YT);previous?.()};
    const script=document.createElement('script');
    script.src='https://www.youtube.com/iframe_api';
    script.onerror=()=>{api=null;reject(new Error('Player unavailable'))};
    document.head.append(script);
  });
  return api;
}
function stop(){
  const s=active;if(!s)return;active=null;
  clearTimeout(s.wait);clearTimeout(s.limit);clearTimeout(s.clock);
  s.box?.remove();s.player?.destroy();
}
function place(box,x,y){
  const w=Math.min(480,document.documentElement.clientWidth-24),h=Math.max(200,Math.round(w*9/16)),height=h+40;
  if(w<200||innerHeight<height+12)return false;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  let left=x+28,top=y-height/2;
  if(left+w>innerWidth-16){
    if(x>w+44)left=x-w-28;
    else{left=(innerWidth-w)/2;top=y>innerHeight/2?y-height-28:y+28}
  }
  Object.assign(box.style,{width:w+'px',left:clamp(left,8,document.documentElement.clientWidth-w-8)+'px',top:clamp(top,6,innerHeight-height-6)+'px'});
  return true;
}
async function start(s){
  if(active!==s||!s.node.isConnected||document.hidden||document.querySelector('dialog[open]'))return stop();
  const box=s.box=document.createElement('div'),status=document.createElement('div'),slot=document.createElement('div');
  box.className='glimpse';status.setAttribute('role','status');status.textContent='Loading preview…';
  box.append(status,slot);
  if(!place(box,s.x,s.y))return stop();
  document.body.append(box);
  function fail(){
    if(active!==s)return;
    status.textContent='Preview unavailable · Open project to watch';
    clearTimeout(s.limit);s.limit=setTimeout(stop,1300);
  }
  s.limit=setTimeout(fail,10000);
  try{
    const Y=await ready();if(active!==s)return;
    const startAt=Math.max(0,Math.min(20,Math.floor((Number(s.p.duration)||0)*.15)));
    s.player=new Y.Player(slot,{host:'https://www.youtube-nocookie.com',videoId:s.p.videoId,
      width:'100%',height:'100%',playerVars:{origin:location.origin,playsinline:1,controls:0,disablekb:1,rel:0,start:startAt},
      events:{
        onReady:e=>{if(active!==s)return;e.target.mute();e.target.playVideo()},
        onError:fail,onAutoplayBlocked:fail,
        onStateChange:e=>{
          if(active!==s)return;
          if(e.data===Y.PlayerState.ENDED)return stop();
          if(e.data!==Y.PlayerState.PLAYING||s.clock)return;
          clearTimeout(s.limit);
          status.textContent='4s preview  ·  Muted   /   '+s.p.title;
          box.classList.add('running');s.clock=setTimeout(stop,4000);
        }
      }
    });
  }catch{fail()}
}
function queue(node,p,x,y,kind,delay){
  stop();if(!eligible(p))return;
  const s=active={node,p,x,y,kind};s.wait=setTimeout(()=>start(s),delay);
}
function bind(node,get){
  if(!node)return;
  node.classList.add('can-preview');
  node.setAttribute('aria-keyshortcuts','Shift+Enter');
  let touch=null,suppress=false;
  node.addEventListener('pointerenter',e=>{
    if(e.pointerType!=='mouse'||e.buttons||matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.classList.contains('motion-paused'))return;
    queue(node,get(),e.clientX,e.clientY,'mouse',380)
  });
  node.addEventListener('pointerleave',()=>{if(active?.node===node&&active.kind==='mouse')stop()});
  node.addEventListener('pointerdown',e=>{
    stop();suppress=false;touch=null;
    if(e.pointerType==='mouse'||!e.isPrimary)return;
    touch={id:e.pointerId,x:e.clientX,y:e.clientY};
    const t=touch;
    t.timer=setTimeout(()=>{
      if(touch!==t||!eligible(get()))return;
      suppress=true;queue(node,get(),t.x,t.y,'touch',0)
    },500);
  });
  function cancel(){clearTimeout(touch?.timer);touch=null;if(active?.node===node&&active.kind==='touch')stop()}
  node.addEventListener('pointermove',e=>{
    if(touch&&Math.hypot(touch.x-e.clientX,touch.y-e.clientY)>10)cancel();
    if(active?.node===node&&active.kind==='mouse'&&!active.box){active.x=e.clientX;active.y=e.clientY}
  });
  node.addEventListener('pointercancel',cancel);
  node.addEventListener('pointerup',()=>{clearTimeout(touch?.timer);touch=null});
  node.addEventListener('contextmenu',e=>{if(touch||suppress)e.preventDefault()});
  node.addEventListener('click',e=>{
    if(suppress&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();suppress=false;return}
    stop()
  },true);
  node.addEventListener('keydown',e=>{
    if(e.shiftKey&&e.key==='Enter'){
      e.preventDefault();if(e.repeat)return;
      const r=node.getBoundingClientRect();queue(node,get(),r.left+r.width/2,r.top+r.height/2,'keyboard',0)
    }
  });
  node.addEventListener('blur',()=>{if(active?.kind==='keyboard'&&active.node===node)stop()});
}
window.glimpse={stop,bind,eligible};
document.addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
document.addEventListener('visibilitychange',stop);
document.addEventListener('pointerdown',e=>{if(active&&!active.node.contains(e.target))stop()},true);
for(const event of ['pagehide','resize','scroll','hashchange'])addEventListener(event,stop,{passive:true});
})();