const header=document.querySelector('header');
const toggle=header.querySelector('.toggle');
const drawer=document.getElementById('drawer');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');

// Local HTML previews often omit the referrer. Remember only same-tab site clicks.
const siteRoot=new URL('./',location.href);
const backLink=document.querySelector('[data-back]');
const pendingKey='garrett-next-page';
let fromSite=false;
try {
  fromSite=sessionStorage.getItem(pendingKey)===location.href;
  sessionStorage.removeItem(pendingKey);
} catch {}
if(fromSite) history.replaceState({...history.state,churchBack:true},'');
document.addEventListener('click',event=>{
  const anchor=event.target.closest('a[href]');
  if(!anchor || event.defaultPrevented || anchor.target || event.button!==0 ||
     event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if(anchor.classList.contains('skip')){
    event.preventDefault();
    document.querySelector('main').focus();
    return;
  }
  if(anchor===backLink && history.length>1 &&
     (history.state?.churchBack || document.referrer.startsWith(siteRoot.href))){
    event.preventDefault();
    history.back();
    return;
  }
  if(anchor.href!==location.href && anchor.href.startsWith(siteRoot.href)){
    try { sessionStorage.setItem(pendingKey,anchor.href) } catch {}
  }
});

function finishClose(){
  drawer.close();
  drawer.classList.remove('closing');
  toggle.setAttribute('aria-expanded','false');
}
async function dismiss(){
  if(!drawer.open || drawer.classList.contains('closing')) return;
  drawer.classList.add('closing');
  if(!reduce.matches && drawer.getAnimations){
    await Promise.allSettled(drawer.getAnimations().map(a=>a.finished));
  }
  finishClose();
}
toggle.addEventListener('click',()=>{

  drawer.showModal();
  drawer.scrollTop=0;
  toggle.setAttribute('aria-expanded','true');
});
drawer.querySelector('.drawer-head button').addEventListener('click',dismiss);
drawer.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
drawer.addEventListener('click',event=>{
  if(event.target===drawer) dismiss();
  if(event.target.closest('a')) finishClose();
});
window.addEventListener('pagehide',()=>{if(drawer.open)finishClose()});

function onSwipe(element,action) {
  let start;
  element.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
  element.addEventListener('touchend',e=>{
    if(!start) return;
    const dx=e.changedTouches[0].clientX-start.clientX;
    const dy=e.changedTouches[0].clientY-start.clientY;
    if(Math.abs(dx)>65 && Math.abs(dx)>Math.abs(dy)*1.8) action(dx);
    start=null;
  },{passive:true});
}
onSwipe(drawer,dx=>{if(dx<0) dismiss()});

if(!reduce.matches && 'IntersectionObserver' in window){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting) continue;
      entry.target.classList.add('arriving');
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.story,.next,.rows article,.team article,.media-list').forEach(el=>{
    if(el.getBoundingClientRect().top>innerHeight) observer.observe(el);
  });
}
const viewButtons=document.querySelectorAll('.view-options button');
viewButtons.forEach(button=>button.addEventListener('click',()=>{
  viewButtons.forEach(item=>{
    item.setAttribute('aria-pressed',String(item===button));
    document.getElementById(item.getAttribute('aria-controls')).hidden=item!==button;
  });
}));
document.addEventListener('play',event=>{
  if(event.target.matches('audio')) document.querySelectorAll('audio').forEach(el=>{
    if(el!==event.target) el.pause();
  });
},true);

const contactForm=document.getElementById('contact-form');
if(contactForm){
  contactForm.addEventListener('submit',e=>{
    e.preventDefault();
    const body=Array.from(new FormData(contactForm),([name,value])=>name+': '+value).join('\r\n');
    location.href='mailto:info@churchatgarrett.org?subject=Church%20at%20Garrett&body='+encodeURIComponent(body);
  });
  contactForm.hidden=false;
}
