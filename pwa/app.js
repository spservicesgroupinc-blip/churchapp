'use strict';
const $=selector=>document.querySelector(selector);
const main=$('main'), dialog=$('dialog'), statusLine=$('#status');
if(church.demo) $('header a').insertAdjacentHTML('afterend','<span class="demo">Demo</span>');
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(action,label,id='',cls='')=>`<button class="${cls}" data-do="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
const outside=(url,label,cls='')=>`<a class="${cls}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const blank=()=>({me:null,posts:[],events:[],sermons:[],notes:[]});
let state=blank(),filter='All',query='',installPrompt,generation=0,unavailable='',busy=false,noticeTimer;
const route=()=>['community','sermons'].includes(location.hash.slice(1))?location.hash.slice(1):'home';
const archive=[
  ...church.videos.map(([title,key])=>({title,id:key,link:'https://www.youtube.com/watch?v='+key,date:'2020'})),
  ...church.audio.map(([title,link])=>({title,id:'audio-'+link.split('/').pop(),link,date:'2018'}))
];
const library=()=>[...state.sermons,...archive];
const zone='America/Indiana/Indianapolis';
function localTime(date,options){
  return new Intl.DateTimeFormat('en-US',{timeZone:zone,...options}).format(date);
}
// Do calendar arithmetic in Garrett wall time, even on a traveling member's phone.
function wall(date){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric',
    hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,+x.value]));
  return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
}
const stamp=(time,options)=>localTime(time,{...options,timeZone:'UTC'});
const clock=time=>stamp(time,{hour:'numeric',minute:'2-digit'});
const dateLabel=time=>stamp(time,{weekday:'short',month:'short',day:'numeric'});
function schedule(now){
  const day=new Date(now);
  day.setUTCHours(0,0,0,0);
  const regular=[];
  for(let i=0;i<8;i++){
    const time=day.getTime()+i*86400000;
    const weekDay=new Date(time).getUTCDay();
    if(weekDay===0) regular.push({time:time+600*60000,title:'Sunday Worship',service:true});
    if(weekDay===3) regular.push({time:time+1050*60000,title:'Fellowship Meal'},{time:time+1110*60000,title:'Wednesday Worship',service:true});
  }
  const upcoming=regular.filter(e=>e.time+(e.service?90:60)*60000>now);
  const extra=state.events.filter(e=>Number.isFinite(Date.parse(e.starts))).map(e=>({...e,time:wall(new Date(e.starts))}));
  const week=upcoming.concat(extra).filter(e=>e.time<day.getTime()+7*86400000 && (e.time>=now||upcoming.includes(e))).sort((a,b)=>a.time-b.time);
  return {next:upcoming.find(e=>e.service),week};
}
function eventRows(events){
  return events.map(e=>`<div class="event"><div class="day">${stamp(e.time,{weekday:'short'})}<b>${stamp(e.time,{day:'numeric'})}</b></div>
    <div>${esc(e.title)}${e.audience?.startsWith('Group: ')?`<small>${esc(e.audience.slice(7))}</small>`:''}</div><time>${clock(e.time)}</time></div>`).join('');
}
function home(){
  const now=wall(new Date()), {next,week}=schedule(now),hour=new Date(now).getUTCHours();
  const me=state.me;
  const latest=kind=>state.posts.find(p=>p.kind===kind);
  const pastor=latest('Pastor'),alert=latest('Alert'),notice=latest('Announcement');
  const live=now>=next.time-10*60000;
  const greeting=me?'Good '+(hour<12?'morning':hour<17?'afternoon':'evening')+', '+me.name.split(' ')[0]:'Welcome to Church at Garrett';
  const day=stamp(next.time,{day:'numeric'})===stamp(now,{day:'numeric'})?'Today':stamp(next.time,{weekday:'long'});
  const text=pastor?.body||church.welcome;
  return `<div class="between"><h1>My Church</h1>${me?'':button('login','Sign in')}</div>
    <p class="sub">${esc(greeting)}</p>
    ${alert?`<p class="alert">${esc(alert.body)}</p>`:''}
    <section class="hero"><h2>${next.title}</h2>
      <div class="between"><span>${day} at ${clock(next.time)}</span>
      ${live?outside(church.links.facebook,'Watch live ↗'):outside(church.links.directions,'Directions ↗')}</div></section>
    ${church.demo && !me?'<div class="join">New to My Church? '+button('signup','Create account →')+'</div>':''}
    ${notice?`<section><h2>Church news</h2><p>${esc(notice.body)}</p></section>`:''}
    <section class="pastor"><img src="/assets/tom.jpg" alt="Pastor Tom and Laurie"><div>
    <h2>From Pastor Tom</h2><p>${esc(text.slice(0,120))}${text.length>120?'…':''}</p>
    ${pastor?text.length>120?button('message','Read more'):'' : '<a href="/#pastor">Read more →</a>'}</div></section>
    <section><div class="between"><h2>This week</h2>${button('calendar','View all →')}</div>${eventRows(week)}</section>
    ${latest('Fellowship')?`<section><h2>My fellowship</h2><p>${esc(latest('Fellowship').body)}</p><a href="#community">Open community →</a></section>`:''}
    ${!me?'<section><h2>Visiting for the first time?</h2><p>'+esc(church.address)+'</p><a href="/visit">Plan your visit →</a></section>':''}`;
}
const labels={Prayer:'Prayer',Need:'Church need',Fellowship:'Fellowship',Announcement:'Announcement',Pastor:'From Pastor Tom',Alert:'Service alert'};
function post(p){
  const replies=state.posts.filter(x=>x.parent===p.id).reverse();
  return `<article><small>${labels[p.kind]||'Update'} · ${esc(p.audience)} · ${esc(localTime(new Date(p.created),{month:'short',day:'numeric'}))}</small>
  <strong>${esc(p.author)}</strong><p>${esc(p.body)}</p>
  ${replies.map(r=>`<blockquote><strong>${esc(r.author)}</strong><p>${esc(r.body)}</p></blockquote>`).join('')}
  <div class="actions">${p.kind==='Prayer'?(p.prayed?'<small>✓ You prayed</small>':button('pray','I prayed',p.id)):''}
  ${p.audience!=='Public'?button('reply','Reply',p.id):''}</div></article>`;
}
function community(){
  if(!state.me) return `<h1>Community</h1><section><h2>Stay connected</h2>
    <p>Sign in to share a prayer request, see church needs and hear from your fellowship group.</p>
    ${button('login','Member sign-in','','primary')}</section><section><h2>New here?</h2><a href="/ministries">Explore our ministries →</a></section>`;
  const options={All:'All',Prayer:'Prayer',Need:'Needs',...(state.me.groups.length?{Fellowship:'Groups'}:{})};
  const posts=state.posts.filter(p=>!p.parent && (filter==='All'||filter===p.kind));
  return `<div class="between"><h1>Community</h1>${button('post','+ Share')}</div>
    <div class="filters">${Object.entries(options).map(([id,label])=>button('filter',label,id,filter===id?'active':'')).join('')}</div>
    ${posts.map(post).join('')||'<section><h2>Nothing here yet</h2><p>New posts will appear here.</p></section>'}`;
}
function results(){
  return library().filter(s=>(s.title+' '+(s.scripture||'')).toLowerCase().includes(query.trim().toLowerCase())).map(s=>
    `<button class="record" data-do="listen" data-id="${esc(s.id)}"><span class="play">▷</span><span>${esc(s.title)}
    <small>${/\.mp3($|\?)/i.test(s.link)?'Audio':'Watch'} · ${esc(String(s.date).slice(0,10))}${s.scripture?' · '+esc(s.scripture):''}</small></span></button>`).join('')||'<p>No matching sermons.</p>';
}
function sermons(){
  return `<h1>Sermons</h1><input type="search" aria-label="Search sermons" placeholder="Search sermons" value="${esc(query)}">
  <div id="library">${results()}</div>`;
}
function render(){
  const page=route();
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+page?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
  main.innerHTML=({home,community,sermons})[page]();
}
function show(title,html){
  dialog.innerHTML=`<div class="between"><h2 id="heading">${esc(title)}</h2><button data-do="close" aria-label="Close">×</button></div>${html}<p role="alert"></p>`;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  dialog.querySelector('[autofocus]')?.focus();
}
function form(action,fields,label){
  return `<form data-action="${action}">${fields}<button type="submit" class="primary">${label}</button></form>`;
}
const bodyField=(value='',max=2200)=>`<textarea aria-label="Message" name="body" rows="5" ${max===2200?'required':''} maxlength="${max}">${esc(value)}</textarea>`;
const option=(id,title)=>`<option value="${esc(id)}">${esc(title)}</option>`;
const audience=staff=>`<label>Share with<select name="audience">${['Members',...state.me.groups,...(staff?['Public']:[])].map(a=>option(a,a)).join('')}</select></label>`;
const titleField='<label>Title<input required name="title" maxlength="130"></label>';
function compose(staff){
  const types=staff?['Announcement','Alert','Pastor']:['Prayer','Need',...(state.me.groups.length?['Fellowship']:[])];
  show(staff?'Post an update':'Share with church',form('post',
    '<label>Post type<select name="kind">'+types.map(k=>option(k,labels[k])).join('')+'</select></label>'+audience(staff)+
    '<label>Message'+bodyField()+'</label><small>Everyone in the selected audience can read this. Leave out private details.</small>','Share'));
}
function listen(id){
  const s=library().find(s=>s.id===id);
  if(!s) return;
  const path=/^https:\/\//i.test(s.link)?s.link:'';
  const notes=state.me?form('note','<input type="hidden" name="id" value="'+esc(id)+'"><label>'+(church.demo?'Demo notes':'My private notes')+bodyField(new Map(state.notes).get(id),4000)+'</label>','Save notes'):button('login','Sign in to take notes');
  show(s.title,`<p>${esc(s.scripture)}</p>${!path?'Recording unavailable':/\.mp3($|\?)/i.test(path)?
    '<audio controls preload="none" src="'+esc(path)+'"></audio>'+outside(path,'Open recording ↗'):outside(path,'Watch sermon ↗','primary')}${notes}`);
}
function menu(){
  show('My Church',`<div class="menu">${state.me?'<b>'+esc(state.me.name)+(church.demo?(state.me.staff?' · Staff':' · Member'):'')+'</b>':button('login','Member sign-in')}
  ${state.me?.staff?button('staff','Staff tools'):''}
  ${church.demo && state.me?button('sample','Switch demo account'):''}
  ${button('calendar','Calendar')}${outside(church.links.giving,'Give ↗')}
  <a href="/about">Church information</a><a href="/contact">Contact & prayer</a>
  ${!matchMedia('(display-mode: standalone)').matches?button('install','Install My Church'):''}
  ${button('refresh','Refresh updates')}${state.me?button('logout','Sign out'):''}</div>`);
}
function sampleLogin(){
  show('Try a sample account',`<p>Choose a sample role to explore My Church.</p>
    <div class="demo-pins"><span>Member <b>1234</b></span><span>Staff <b>5678</b></span></div>
    ${form('demoLogin','<label>Demo PIN<input required autofocus name="pin" inputmode="numeric" autocomplete="off" pattern="[0-9]{4}" maxlength="4"></label>','Sign in')}
    <small>Changes are temporary. Please use sample information.</small>${button('login','Use email instead')}`);
}
function accountForm(signup){
  const email=dialog.querySelector('[name=email]')?.value||'';
  const title=signup?'Join My Church':'Welcome back';
  dialog.innerHTML=`<div class="account">
    <div class="account-photo">
      <button data-do="close" aria-label="Close">×</button>
      <span>Church at Garrett</span><h2 id="heading">${title}</h2>
    </div>
    <div class="account-content">
      <p>${signup?'Save sermon notes, share prayer requests and follow your fellowship group.':'Sign in to see what’s happening in your church community.'}</p>
      <form data-action="${signup?'signup':'signin'}" method="post">
        <label for="account-email">Email address</label>
        <input type="email" id="account-email" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254" value="${esc(email)}" placeholder="you@example.com">
        <label for="account-password">Password</label>
        <div class="password">
          <input type="password" id="account-password" name="password" autocomplete="${signup?'new':'current'}-password" minlength="8" maxlength="128" required ${signup?'aria-describedby="password-help"':''}>
          <button type="button" data-do="reveal" aria-label="Show password" aria-pressed="false">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="m3 3 18 18"/></svg>
          </button>
        </div>
        ${signup?'<small id="password-help">Use at least 8 characters and a password unique to this demo.</small>':''}
        <p role="alert"></p>
        <button class="primary" type="submit">${signup?'Create account':'Sign in'} <span aria-hidden="true">→</span></button>
      </form>
      <div class="switch">${signup?'Already have an account?':'New to My Church?'} ${signup?button('login','Sign in'):button('signup','Create account')}</div>
      ${signup?'':button('sample','Try a sample account','','sample')}
    </div></div>`;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  if(matchMedia('(pointer:fine)').matches) dialog.querySelector(email?'[name=password]':'[name=email]').focus();
}
function login(){
  if(church.demo) return accountForm(false);
  show('Member sign-in',`<p>Use the email address on your church membership record.</p>
    ${form('request','<label>Email address<input type="email" autocomplete="email" required name="email" maxlength="254" autofocus></label>','Email me a code')}
    <a href="/contact">Need access? Contact the church →</a>`);
}
function verify(email){
  show('Check your email',`<p>If ${esc(email)} is on the roster, you’ll receive a six-digit code. It expires in 10 minutes.</p>
  ${form('verify',`<input type="hidden" name="email" value="${esc(email)}"><label>Sign-in code<input required autofocus name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6"></label>
    <label hidden>Staff access key<input type="password" autocomplete="current-password" name="staffKey"></label>`,'Sign in')}
  ${button('login','Request another code')}`);
}
async function api(action,data={}){
  const response=await fetch('/api/church',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,data}),cache:'no-store'});
  const value=await response.json();
  if(value.expired && action!=='load') clearUser();
  if(value.staffKeyRequired) {
    const key=dialog.querySelector('[name=staffKey]');
    if(key){key.parentElement.hidden=false;key.focus();}
  }
  if(!response.ok || value.error) throw Object.assign(Error(value.error||'Please try again.'),{expired:value.expired});
  if(Boolean(value.demo)!==Boolean(church.demo)) throw Error('My Church has changed. Close the app and reopen it to update.');
  return value;
}
function clearUser(){
  generation++;state=blank();filter='All';query='';dialog.close();render();
}
function message(text,success=false){
  clearTimeout(noticeTimer);
  statusLine.classList.toggle('success',success);
  if(success) noticeTimer=setTimeout(()=>{statusLine.textContent='';statusLine.classList.remove('success');},3200);
  if(dialog.open) dialog.querySelector('[role=alert]').textContent=text;
  else statusLine.textContent=text;
}
function failure(err){return err instanceof TypeError || err instanceof SyntaxError?'Unable to connect. Check your internet connection.':err.message;}
async function refresh(){
  const version=++generation;
  try {
    const result=await api('load');
    const next=result.view||result;
    if(version!==generation) return;
    if(state.me && (!next.me||state.me.name!==next.me.name)) dialog.close();
    state=next;unavailable='';
    statusLine.textContent='';
  } catch(err){
    if(version!==generation) return;
    if(err.expired){
      clearUser();
      message(err.message);
      return;
    }
    unavailable=failure(err);
    message(navigator.onLine?unavailable:'Offline · Showing the regular service schedule.');
    if(!dialog.open) state=blank();
  }
  if(!main.querySelector('input:focus')) render();
}
async function mutate(action,data){
  const value=await api(action,data);
  if(action==='request') return verify(data.email);
  dialog.close();filter='All';
  if(value.demo){
    generation++;
    state=value.view;
    unavailable='';statusLine.textContent='';
    const signedIn=['demoLogin','signup','signin'].includes(action);
    if(signedIn) query='';
    render();
    if(signedIn) return;
  } else await refresh();
  if(!unavailable && action!=='verify') message(action==='note'?'Notes saved.':action==='pray'?'Prayer acknowledged.':'Shared successfully.',true);
}
async function run(task){
  if(busy) return;
  busy=true;
  document.body.setAttribute('aria-busy','true');
  const submit=dialog.querySelector('.account [type=submit]');
  const submitLabel=submit?.firstChild;
  const originalLabel=submitLabel?.textContent;
  if(submit){
    dialog.querySelector('[role=alert]').textContent='';
    submit.disabled=true;
    submitLabel.textContent=submit.form.dataset.action==='signup'?'Creating account…':'Signing in…';
  } else if(dialog.open) dialog.querySelector('[role=alert]').textContent='Please wait…';
  try{await task();}catch(err){message(failure(err));}
  finally{
    if(submit && submit.isConnected){
      submit.disabled=false;
      submitLabel.textContent=originalLabel;
    }
    busy=false;document.body.removeAttribute('aria-busy');
  }
}
dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(e.target));
  run(()=>mutate(e.target.dataset.action,data));
});
dialog.addEventListener('change',e=>{
  if(e.target.name==='kind'){
    const target=dialog.querySelector('[name=audience]');
    target.options[0].disabled=e.target.value==='Fellowship';
    if(target.options[0].disabled) target.selectedIndex=1;
  }
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');
  if(!b) return;
  const {do:action,id}=b.dataset;
  if(action==='close') return dialog.close();
  if(busy) return;
  switch(action){
    case 'menu':return menu();
    case 'login':return login();
    case 'signup':if(church.demo) accountForm(true);return;
    case 'sample':if(church.demo) sampleLogin();return;
    case 'reveal':{
      const input=dialog.querySelector('[name=password]');
      const visible=input.type==='password';
      input.type=visible?'text':'password';
      b.setAttribute('aria-pressed',String(visible));
      b.setAttribute('aria-label',visible?'Hide password':'Show password');
      return;
    }
    case 'message':return show('From Pastor Tom','<p>'+esc(state.posts.find(p=>p.kind==='Pastor').body)+'</p>');
    case 'post':return compose(false);
    case 'announcement':return compose(true);
    case 'reply':return show('Reply',form('post','<input type="hidden" name="parent" value="'+esc(id)+'"><p>Shared with the original audience.</p>'+bodyField(),'Reply'));
    case 'pray':return run(()=>mutate('pray',{id}));
    case 'filter':filter=id;return render();
    case 'listen':return listen(id);
    case 'staff':return show('Staff tools','<div class="menu">'+button('announcement','Post an update')+button('event','Create an event')+button('sermon','Add a sermon')+'</div>');
    case 'event':return show('Create an event',form('event',titleField+'<label>Date and time in Garrett<input type="datetime-local" name="starts" required></label>'+audience(true),'Publish event'));
    case 'sermon':return show('Add a sermon',form('sermon',titleField+'<label>Date<input type="date" name="date" required></label><label>Scripture<input name="scripture" maxlength="200"></label><label>Public video or MP3 link<input name="link" type="url" required maxlength="1000"></label>','Publish publicly'));
    case 'calendar':{
      const now=wall(new Date());
      const extra=state.events.filter(e=>Number.isFinite(Date.parse(e.starts))).map(e=>({...e,time:wall(new Date(e.starts))})).filter(e=>e.time>=now).sort((a,b)=>a.time-b.time);
      return show('Calendar','<p>Sunday worship at 10 AM. Wednesday meal at 5:30 PM, followed by worship at 6:30 PM.</p>'+
        extra.map(e=>'<article><small>'+dateLabel(e.time)+' · '+clock(e.time)+'</small><strong>'+esc(e.title)+'</strong></article>').join('')+outside(church.links.google,'Open church calendar ↗'));
    }
    case 'install':
      if(installPrompt){installPrompt.prompt();installPrompt=null;return;}
      return show('Install My Church','<p>On iPhone, open this page in Safari and choose Share, then Add to Home Screen.</p><p>On Android, open the browser menu and choose Install app or Add to Home screen.</p>');
    case 'refresh':dialog.close();return run(refresh);
    case 'logout':return run(async()=>{
      clearUser();
      try{
        const result=await api('logout');
        if(result.demo){state=result.view;render();return;}
      }
      catch{throw Error('Sign-out couldn’t be confirmed. Reconnect and try again before sharing this device.');}
      await refresh();
    });
  }
});
main.addEventListener('input',e=>{
  if(e.target.type==='search'){query=e.target.value;$('#library').innerHTML=results();}
});
dialog.addEventListener('close',()=>{if(!dialog.open) dialog.innerHTML='';});
window.addEventListener('hashchange',()=>{dialog.close();render();scrollTo(0,0);main.focus({preventScroll:true});});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('online',()=>{if(!busy&&!dialog.open) refresh();});
setInterval(()=>{
  if(!document.hidden && !busy && !dialog.open && route()==='home') render();
},60000);
window.addEventListener('pageshow',e=>{if(e.persisted){clearUser();refresh();}});
let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) hiddenAt=Date.now();
  else if(Date.now()-hiddenAt>60000&&!busy&&!dialog.open) refresh();
});
if('serviceWorker' in navigator) navigator.serviceWorker.register('/my-church-sw.js',{scope:'/my-church'}).catch(()=>message('Offline access is unavailable.'));
render();
refresh();
