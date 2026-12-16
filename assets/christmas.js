// The template keeps both posters off the network until the invitation is needed.
(() => {
  const template=document.getElementById('christmas-invitation');
  if(!template || typeof HTMLDialogElement==='undefined') return;
  const starts=Date.parse('2026-12-20T10:00:00-05:00'); // Garrett, Indiana
  const key='garrett-christmas-2026';
  let dialog, pending=false;

  function canShow(){
    if(document.hidden || document.querySelector('dialog[open]')) return false;
    if(location.hash==='#christmas') return true;
    if(location.hash || Date.now()>=starts || window.scrollY>10 || document.activeElement!==document.body) return false;
    try{return !sessionStorage.getItem(key);}catch{return true;}
  }

  async function show(){
    if(pending || !canShow()) return;
    if(!dialog){
      dialog=template.content.querySelector('dialog').cloneNode(true);
      document.body.append(dialog);
      dialog.querySelector('button').addEventListener('click',()=>dialog.close());
      dialog.addEventListener('click',event=>{
        if(event.target===dialog || event.target.closest('a')) dialog.close();
      });
      dialog.addEventListener('close',()=>{
        if(location.hash==='#christmas') history.replaceState(history.state,'',location.href.split('#')[0]);
      });
    }
    pending=true;
    const image=dialog.querySelector('img');
    try{
      await image.decode();
    }catch{
      // Leave the homepage usable if the selected image could not load.
      if(!image.naturalWidth) return;
    }finally{
      pending=false;
    }
    if(!canShow()) return;
    dialog.showModal();
    try{sessionStorage.setItem(key,'seen');}catch{}
  }

  window.addEventListener('hashchange',()=>{if(location.hash==='#christmas') show();});
  window.addEventListener('pagehide',()=>{if(dialog?.open) dialog.close();});
  if(location.hash==='#christmas') show();
  else if(canShow()) setTimeout(show,950);
})();
