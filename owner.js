(() => {
'use strict';
if (window.top !== window.self || location.origin !== 'https://emmanuelbolos025-code.github.io') {
  document.body.replaceChildren();
  return;
}
const $ = id => document.getElementById(id);
$('login').hidden=false;
const owner = 'emmanuelbolos025-code';
const repo = '/repos/'+owner+'/'+owner+'.github.io';
const path = repo+'/contents/projects.json';
const enc = new TextEncoder(), dec = new TextDecoder('utf-8',{fatal:true});
const bytes = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
function base64(data) {
  let s='';
  for(let i=0;i<data.length;i+=16384) s+=String.fromCharCode(...data.subarray(i,i+16384));
  return btoa(s);
}
const random = n => crypto.getRandomValues(new Uint8Array(n));
const aad = enc.encode('portfolio-v1:'+path);
let token='', key, salt, sha, catalog, all=[], hidden=new Set(), privateView=false, busy=false, stale=false;
let timer, generation=0;
function clearSession() {
  generation++;
  clearTimeout(timer);
  token=''; key=salt=sha=catalog=undefined;
  all=[]; hidden=new Set(); privateView=busy=stale=false;
  $('grid').replaceChildren(); $('tabs').replaceChildren();
  for(const id of ['status','error','heading','note']) $(id).textContent='';
  $('search').value=''; $('auth').reset();
  $('confirm').required=false; $('repeat').hidden=true;
  $('board').hidden=$('lock').hidden=true; $('login').hidden=false;
  $('enter').disabled=false; $('enter').textContent='Continue →';
}
function touch(){
  if(!token) return;
  clearTimeout(timer);
  timer=setTimeout(clearSession,15*60*1000);
}
window.addEventListener('pagehide',clearSession);
window.addEventListener('pageshow',e=>{if(e.persisted)clearSession()});
for(const type of ['pointerdown','keydown','scroll']) window.addEventListener(type,touch,{passive:true});
$('lock').onclick=clearSession;
async function api(url,method='GET',body) {
  const response=await fetch('https://api.github.com'+url,{
    method,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
    body:body?JSON.stringify(body):undefined
  });
  if(!response.ok) {
    if(response.status===409||response.status===422) throw Error('May pagbabago sa GitHub. Mag-sign in ulit para makuha ang bagong listahan.');
    if(response.status===401||response.status===403||response.status===404) throw Error('Suriin ang token, expiration, napiling repository at Contents permission sa GitHub.');
    throw Error('Hindi makumpirma ng GitHub ang request. Mag-sign in ulit at suriin ang listahan.');
  }
  return response.json();
}
async function derive(phrase,salt) {
  const material=await crypto.subtle.importKey('raw',enc.encode(phrase),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function pack(items,next,source,k,s) {
  const iv=random(12);
  const vault=items.flatMap((project,index)=>next.has(project.id)?[{index,project}]:[]);
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},k,enc.encode(JSON.stringify(vault)));
  return {...source,projects:items.filter(p=>!next.has(p.id)),vault:{v:1,salt:base64(s),iv:base64(iv),data:base64(new Uint8Array(cipher))}};
}
async function unpack(data,k) {
  const list=[...data.projects], ids=new Set();
  if(data.vault){
    const v=data.vault;
    if(v.v!==1) throw Error('Hindi suportado ang bersyon ng listahan.');
    let entries;
    try{
      const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(v.iv),additionalData:aad},k,bytes(v.data));
      entries=JSON.parse(dec.decode(clear));
    }catch{throw Error('Hindi mabuksan ang listahan. Suriin ang portfolio passphrase.')}
    for(const {index,project} of entries){list.splice(index,0,project);ids.add(project.id)}
  }
  if(list.some(p=>!p.id)||new Set(list.map(p=>p.id)).size!==list.length)throw Error('May mali o dobleng project ID. Walang binago.');
  return {list,ids};
}
$('auth').onsubmit=async e=>{
  e.preventDefault();
  const session=++generation;
  $('enter').disabled=true; $('error').textContent='';
  token=$('token').value.trim(); touch();
  try{
    if(!/^github_pat_[\w]+$/.test(token)) throw Error('Fine-grained GitHub token ang kailangan.');
    const user=await api('/user');
    if(user.id!==361231878||user.login.toLowerCase()!==owner)throw Error('Para lang ito sa may-ari ng portfolio.');
    if(session!==generation)return;
    const file=await api(path+'?ref=main');
    if(session!==generation)return;
    if(file.encoding!=='base64'||!file.sha)throw Error('Hindi nabasa ang catalog.');
    const data=JSON.parse(dec.decode(bytes(file.content)));
    if(!data.vault && $('repeat').hidden){
      $('repeat').hidden=false; $('confirm').required=true;
      $('enter').textContent='Open manager →'; $('confirm').focus();
      return;
    }
    if(!data.vault && $('phrase').value!==$('confirm').value)throw Error('Hindi tugma ang dalawang passphrase.');
    const s=data.vault?bytes(data.vault.salt):random(16);
    const k=await derive($('phrase').value,s);
    const state=await unpack(data,k);
    if(session!==generation)return;
    key=k; salt=s; catalog=data; sha=file.sha; all=state.list; hidden=state.ids;
    $('auth').reset(); $('login').hidden=true;
    $('board').hidden=$('lock').hidden=false;
    render('Piliin ang × para itago ang isang project.');
  }catch(err){
    if(session===generation){token='';$('error').textContent=err.message}
  }finally{if(session===generation)$('enter').disabled=false}
};
function el(tag,label,cls){
  const n=document.createElement(tag);if(label!==undefined)n.textContent=label;if(cls)n.className=cls;return n;
}
function render(message){
  $('heading').textContent=privateView?'Private Projects':'Public Projects';
  $('note').textContent=(privateView?'Pindutin ang ✓ para ibalik sa public portfolio.':'Pindutin ang × para ilipat sa Private Projects.')+' Maaaring mabuksan pa rin ang dating direct links at mga lumang bersyon sa GitHub.';
  $('tabs').replaceChildren();
  for(const isPrivate of [false,true]){
    const tab=el('button',(isPrivate?'Private Projects · ':'Public · ')+(isPrivate?hidden.size:all.length-hidden.size));
    tab.setAttribute('aria-pressed',String(isPrivate===privateView));
    tab.onclick=()=>{privateView=isPrivate;$('search').value='';render();};
    $('tabs').append(tab);
  }
  if(message!==undefined){$('status').textContent=message;$('status').className=''}
  const query=$('search').value.trim().toLowerCase();
  const grid=$('grid');grid.replaceChildren();
  for(const p of all){
    if(hidden.has(p.id)!==privateView||![p.title,p.category,p.year,p.description].join(' ').toLowerCase().includes(query))continue;
    const card=el('article'),img=el('img'),info=el('div');
    img.alt='';img.loading='lazy';img.src=p.poster;
    info.append(el('small',[p.category,p.year].filter(Boolean).join(' · ')),el('h2',p.title));
    const action=el('button',privateView?'✓':'×',privateView?'restore':'');
    action.title=(privateView?'Ibalik sa public portfolio: ':'Itago sa portfolio: ')+p.title;
    action.setAttribute('aria-label',action.title);action.disabled=busy||stale;
    action.onclick=()=>move(p);
    card.append(img,info,action);grid.append(card);
  }
  if(!grid.childElementCount)grid.append(el('p',query?'Walang tumugma sa paghahanap.':privateView?'Wala ka pang nakatagong project.':'Walang public project.'));
}
$('search').oninput=()=>render();
async function move(project) {
  if(busy||stale||!key)return;
  const session=generation;
  const restore=hidden.has(project.id);
  const next=new Set(hidden);
  if(restore)next.delete(project.id);else next.add(project.id);
  busy=true;
  $('status').textContent='Sine-save sa GitHub…';
  $('grid').querySelectorAll('button').forEach(b=>b.disabled=true);
  try{
    const data=await pack(all,next,catalog,key,salt);
    if(session!==generation)return;
    const content=base64(enc.encode(JSON.stringify(data)));
    const result=await api(path,'PUT',{message:'Update portfolio visibility',branch:'main',sha,content});
    if(session!==generation)return;
    if(!result.content?.sha)throw Error('Mag-sign in ulit para makumpirma ang pagbabago.');
    sha=result.content.sha; catalog=data; hidden=next;busy=false;
    render((restore?'Ibinalik sa Public Projects':'Inilipat sa Private Projects')+' — '+project.title+'. Naka-save sa GitHub. Maghintay ng ilang minuto para mag-update ang live site.');
  }catch(err){
    if(session!==generation)return;
    busy=false;stale=true;render();
    $('status').className='bad';$('status').textContent=err.message+' Mag-sign out at bumalik para i-check bago ulitin.';
  }
}
})();