// Run node build.cjs to regenerate the selected site and two alternative homepages.
const fs = require('node:fs');
process.chdir(__dirname);
const {home:h,about:a,ministries:m,media,calendar:cal,contact:ct,giving:g,video:v,audio:au}=require('./church-copy.json');
const beliefs = require('./beliefs.json');
const {videos, audio} = require('./archive.json');
const {loginUrl} = require('./app.config.json');
const vercel = process.argv.includes('--vercel');
const staging = vercel || process.argv.includes('--site');
const preview = !staging && !loginUrl;
const output = vercel ? 'dist/' : staging ? 'site/' : '';
const production = vercel && process.env.VERCEL_ENV === 'production';
const origin = 'https://churchatgarrett.org';
const route = id => id === 'home' ? '/' : '/' + id;
if (loginUrl !== null) {
  const url = new URL(loginUrl);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.href !== loginUrl) {
    throw new Error('Provide a canonical HTTPS app login URL without credentials, parameters or fragments.');
  }
}
if (staging) {
  fs.mkdirSync(output, {recursive:true});
  fs.mkdirSync(output+'assets/fonts', {recursive:true});
  for(const asset of ['logo.png','chapel.jpg','entrance.jpeg','tom.jpg','brandon.jpg','reyes.jpg','cordes.jpg',
    'christmas-sunday.jpg','christmas-mobile.jpg','christmas.css','christmas.js']){
    fs.copyFileSync('assets/'+asset,output+'assets/'+asset);
  }
  for(const font of ['dm-sans','newsreader','italic','playfair-display','space-grotesk']){
    for(const suffix of font === 'italic' ? ['.woff2'] : ['.woff2','-LICENSE.txt']){
      fs.copyFileSync('assets/fonts/'+font+suffix,output+'assets/fonts/'+font+suffix);
    }
  }
  for(const f of ['church.css','church.js']) fs.copyFileSync(f,output+f);
}
const links = {
  directions: 'https://www.google.com/maps/dir/?api=1&destination=1370+S+Randolph+St+Garrett+IN+46738',
  facebook: 'https://www.facebook.com/churchatgarrett/?ref=embed_page#',
  google: 'https://calendar.google.com/calendar/embed?src=churchatgarrett%40gmail.com&ctz=America%2FIndiana%2FIndianapolis',
  giving: 'https://app.faithteams.com/portal/desktop/give.html?c=811e6df5-5046-11ea-ac84-0a5ffbc0ff04',
  prayer: 'mailto:info@churchatgarrett.org?subject=Prayer%20request',
  email: 'mailto:info@churchatgarrett.org',
  phone: 'tel:+12603571829'
};
const address = '1370 S Randolph St, Garrett, IN 46738';
const paths = {
  home:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0',
  arrow:'M4 12h16m-7-7 7 7-7 7',
  external:'M5 19 19 5M5 5h14v14',
  down:'m6 9 6 6 6-6',
  heart:'M12 21C9 18 2 14 2 8.2A5.2 5.2 0 0 1 12 6a5.2 5.2 0 0 1 10 2.2C22 14 15 18 12 21Z',
  menu:'M2 8h20M7 16h15',
  close:'M4 4l16 16M4 20 20 4',
  play:'M8 5v14l12-7Z',
  sun:'M1 18h22M5 22h14M6 18a6 6 0 0 1 12 0M12 2v5M3 7l3 3M21 7l-3 3M1 13l2 .5M23 13l-2 .5',
  moon:'M20.8 14.5A9.5 9.5 0 0 1 9.5 3.2a9.5 9.5 0 1 0 11.3 11.3ZM17 1v6M14 4h6M21 8v3M19.5 9.5h3',
  pin:'M20 10c0 6-8 13-8 13S4 16 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  calendar:'M3 5h18v16H3zM3 10h18M8 2v6m8-6v6M7 14h2m3 0h2m3 0h.1M7 18h2m3 0h2',
  book:'M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15',
  people:'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8m2 3a7 7 0 0 1 4 6'
};
function icon(name) {
  return `<svg class="icon ${name}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}
function link(to, text, cls='textlink', symbol='arrow') {
  const href = links[to] || (to.startsWith('https://') ? to : '#' + to);
  return `<a class="${cls}" href="${href}" ${href.startsWith('https:')?'target="_blank" rel="noopener"':''}>${text}${symbol?icon(symbol):''}</a>`;
}
const brand = '<a href="#home" aria-label="Church at Garrett home" class="brand"><img alt="Church at Garrett · A Community Church" src="assets/logo.png"></a>';
const appUrl=vercel?'/my-church':loginUrl || (preview?'#login':null);
const login=appUrl?`<a class="login" href="${appUrl}"><img src="pwa/icon-192.png" width="42" height="42" alt=""><span>MyChurchApp<small>Member sign-in</small></span></a>`:'';
if(staging && !vercel && appUrl){
  fs.mkdirSync(output+'pwa',{recursive:true});
  fs.copyFileSync('pwa/icon-192.png',output+'pwa/icon-192.png');
}
const quickLinks=[['visit','pin','Visit'],['watch','play','Watch'],['calendar','calendar','Calendar'],['give','heart','Give']];
const header = `<nav class="rail" aria-label="Main">
  <button type="button" aria-label="Open menu" class="toggle" aria-haspopup="dialog" aria-expanded="false" aria-controls="drawer">${icon('menu')}Menu</button>
  ${quickLinks.map(([id,symbol,label])=>link(id,icon(symbol)+label,'shortcut','')).join('')}
  ${login}
</nav>`;
const menuItems = [
  ['home','Home'],['visit','Plan Your Visit'],['about','Our Church'],['beliefs','What We Believe'],
  ['ministries','Ministries'],['calendar','Calendar'],['watch','Watch Online'],['contact','Contact & Prayer']
];
function drawer(current) {
  return `<dialog id="drawer" aria-label="Site menu">
    <div class="drawer-head">${brand}<button type="button" autofocus aria-label="Close menu">${icon('close')}</button></div>
    <div class="drawer-content">
      <nav aria-label="Explore">${menuItems.map(([slug,title],i)=>
        `<a href="#${slug}" style="--order:${i}" ${current===slug?'aria-current="page"':''}>${title}${icon('arrow')}</a>`
      ).join('')}</nav>
      <div class="drawer-actions">${link('give',icon('heart')+'Give','btn','')}${login}</div>
      <div class="drawer-visit">
        <strong>Join us in Garrett</strong>
        <div>Sunday worship at 10 AM<br>Wednesday meal at 5:30 PM, followed by worship</div>
        ${link('directions',icon('pin')+'1370 S Randolph St','textlink','external')}
      </div>
    </div>
  </dialog>`;
}
const footer=`<div class="wrap">
  <div class="foot">${brand}
  <div>${link('directions',address,'','')}<br>${link('phone','260-357-1829','','')} · ${link('email','info@churchatgarrett.org','','')}</div>
  <div>${link('contact','Request Prayer','','')}<br>${link('directions','Get Directions','','')}</div></div>
  <div class="credit">© ${new Date().getFullYear()} Church at Garrett ${link('home','Back to home','','arrow')}</div>
</div>`;
const slides=[
  ['chapel.jpg','The brick gable and cupola of Church at Garrett'],
  ['entrance.jpeg','The main entrance on South Randolph Street']
];
const plan=link('visit','Plan Your Visit','btn');
const watch=link('watch',icon('play')+'Watch Online','btn outline','');
const directions=link('directions','Get Directions','textlink','external');
const eyebrow=text=>`<div class="eyebrow">${text}</div>`;
const services=[
  ['sun','Sunday Morning Service:','10:00 AM'],
  ['moon','Wednesday meal','5:30 PM']
];
function times() {
  return `<section class="times" aria-label="Welcome and location"><div class="wrap">
    <div class="greeting">${eyebrow(h.welcome)}<h2>${h.headline}</h2></div>
    <a target="_blank" rel="noopener" href="${links.directions}">${icon('pin')}<div><h2>${h.location} ${icon('external')}</h2>${h.street}, ${h.city}</div></a>
  </div></section>`;
}
const welcome = `<section class="hero">
  ${slides.map(([image,alt],i)=>`<img class="scenery${i?' second':''}" src="assets/${image}" alt="${alt}" aria-hidden="${i!==0}" fetchpriority="${i?'low':'high'}">`).join('')}
  <svg width="0" height="0" aria-hidden="true" style="position:absolute">
    <defs><filter id="logo-paper" color-interpolation-filters="sRGB">
      <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -1.7 0 0 1.67" result="logo"/>
      <feColorMatrix in="SourceGraphic" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -0.16 0 0.16 0 0" result="blueShade"/>
      <feComposite in="blueShade" in2="logo" operator="atop"/>
    </filter></defs>
  </svg>
  <div class="wrap"><div class="hero-logo"><img src="assets/logo.png" width="292" height="231" alt="Church at Garrett · A Community Church"></div><div class="hero-copy">
    <h1>Worship <em>Times</em></h1>
    <dl class="worship">
      <div><dt>${icon('sun')}Sunday</dt><dd>Worship at <strong>10:00 AM</strong></dd></div>
      <div><dt>${icon('moon')}Every Wednesday</dt><dd>Meal at <strong>5:30 PM</strong>, followed by worship</dd></div>
    </dl>
  </div></div>
</section>${times()}`;
const guide = `<section class="guide-hero wrap">
  <div>${eyebrow('Garrett, Indiana')}
  <h1>Join us<br>this Sunday.</h1>
  <p>New to Church at Garrett? We’d love to meet you. Here’s when and where we gather each week.</p>
  <div class="agenda">${services.map(([sym,title,hour])=>`<div>${icon(sym)}${title}<b>${hour}</b></div>`).join('')}</div>
  <div class="actions">${plan}${directions}</div></div>
  <figure><img src="assets/chapel.jpg" alt="${slides[0][1]}"><figcaption>${icon('pin')}${address}</figcaption></figure>
</section>
<div class="guide-strip"><div class="wrap"><h2>Joining us from home?</h2>${watch}</div></div>`;
const tasks=[['calendar','calendar','Calendar'],['watch','book','Sermons'],['ministries','people','Ministries'],['contact','heart','Prayer']];
const community = `<section class="hub"><div class="wrap">${eyebrow('Church at Garrett  /  Indiana')}
  <div class="hub-intro"><h1>Life together.</h1><div class="actions">${plan}${watch}</div></div>
  <div class="hub-photo"><img src="assets/entrance.jpeg" alt="${slides[1][1]}">
  <a href="#calendar"><span>Sunday worship at 10 AM</span> <span>Wednesday meal at 5:30 PM, followed by worship</span> ${icon('arrow')}</a></div>
  </div></section>
  <nav class="wrap shortcuts" aria-label="Quick links">${tasks.map(([id,sym,title])=>link(id,icon(sym)+title,'task')).join('')}</nav>`;
const paragraphs=parts=>parts.map(text=>`<p>${text}</p>`).join('');
const heading=(label,title)=>`<div class="group-heading">${eyebrow(label)}<h2>${title}</h2></div>`;
const rows=items=>`<div class="rows">${items.map(([title,text,action])=>`<article><h2>${title}</h2><div>${paragraphs(Array.isArray(text)?text:[text])}${action||''}</div></article>`).join('')}</div>`;
const afterHero = `
  <section class="story wrap" id="pastor"><img src="assets/tom.jpg" loading="lazy" alt="Pastor Tom and Laurie Wilcoxson">
    <div><h2 class="eyebrow">${h.pastorHeading}</h2>
    <blockquote>${h.message.replace(' clicking here','<a href="#contact"> clicking here</a>')}</blockquote>
    <strong>${h.signature}</strong>
    ${link('beliefs',a.statement,'btn')}</div>
  </section>
  <section class="ministry-intro"><div class="wrap">${heading(h.ministries,h.mission)}
    <div class="ministry-grid">${h.ministriesList.map(([title,description])=>`<article><h3>${title}</h3><p>${description}</p>${link('ministries','More info')}</article>`).join('')}</div>
  </div></section>
  <section class="home-links wrap">
    <div><h2>${h.about}</h2><p>${h.introduction}</p>${link('about','More info')}</div>
    <div><h2>${h.contact}</h2><p>${h.invitation}</p>${link('contact','More info')}</div>
    <div><h2>${h.times}</h2><p>${h.livestream}</p>${link('watch','Watch Online')}</div>
  </section>`;
const mediaList = (records,sound) => `<div class="media-list">${records.map(([title,id])=>sound
  ? `<div><a href="${id}" target="_blank" rel="noopener">${title} ${icon('external')}</a><audio controls preload="none" aria-label="${title}" src="${id}"></audio></div>`
  : `<a target="_blank" rel="noopener" href="https://www.youtube.com/watch?v=${id}">${icon('play')}${title}${icon('external')}</a>`).join('')}</div>`;
const contactForm=`<form id="contact-form" hidden>
  <p>${ct[9]}</p>
  <div class="fields"><label>Name<input name="Name" required autocomplete="name" maxlength="90"></label>
  <label>Email<input type="email" name="Email" required autocomplete="email" maxlength="150"></label>
  <label>Phone<input type="tel" name="Phone" required autocomplete="tel" maxlength="40"></label></div>
  <label>Message<textarea name="Message" required maxlength="1000" rows="5"></textarea></label>
  <small>Opens your email app. Review and send your message there, or email info@churchatgarrett.org directly.</small>
  <button type="submit" class="btn">Open email draft ${icon('arrow')}</button></form>`;
const pages={
  visit:['Plan Your Visit',a.welcome,
    `<div class="visit-photo"><img src="assets/entrance.jpeg" alt="${slides[1][1]}"></div>
    ${rows([[h.times,[h.sunday,h.meal,h.wednesday],link('calendar','Calendar')],[h.location,[h.street,h.city,h.phone],directions],
    [a.expect,a.visit,link('contact',h.contact)],[m.children[0],m.children[1],link('ministries','More info')]])}`],
  about:[a.title,a.lead,
    `<div class="reading"><p>${a.intro}</p>${heading(a.beliefs,a.faith)}
    ${paragraphs(a.doctrine)}${link('beliefs',a.statement,'btn')}</div>
    ${heading(a.values,a.motto)}${rows(a.principles.map(([title,body])=>[title,body,link('beliefs','More info')]))}
    ${heading(a.expect,a.welcome)}<p class="reading">${a.visit}</p>
    ${heading(a.team,a.meet)}
    <div class="team">${a.leaders.map(([name,desc],i)=>`<article><img src="assets/${['tom','brandon','reyes','cordes'][i]}.jpg" alt=""><div><h3>${name}</h3><p>${desc}</p></div></article>`).join('')}</div>`],
  beliefs:['WHAT WE BELIEVE',a.faith,
    rows(['The Bible','God','Jesus Christ','Salvation','The Holy Spirit','Resurrection','The Church','Evangelism and discipleship','Marriage','Prayer and service','Human life'].map((title,i)=>[title,beliefs[i][0],`<small>${beliefs[i][1]}</small>`]))],
  ministries:[m.title,m.lead,rows([
    [m.groups[0],m.groups.slice(1,3),link('calendar',m.groups[3])],
    [m.seniors[0],m.seniors[1],link('https://godcaresministry.com/',m.seniors[2],'textlink','external')],
    [m.children[0],m.children.slice(1,3),link('https://answersingenesis.org/',m.children[3],'textlink','external')],
    [m.outreach[0],m.outreach[1],link('calendar',m.outreach[2])]])],
  calendar:[cal[0],cal[1],
    `${link('google',cal[2],'btn','external')}${rows([[h.times,[h.sunday,h.meal,h.wednesday],plan],[h.location,[h.street,h.city,h.phone],directions]])}`],
  watch:[media.title,media.lead,
    `<div class="reading"><p>${h.livestream}</p>${link('facebook','Facebook','btn','external')}</div>
    ${rows(media.items.map(([title,body,action],i)=>[title,body,link(['listen','sermons','facebook','facebook'][i],action)]))}`],
  sermons:[v[0],v[1],`<p class="reading">${v[2]}</p><h2 class="section-title">${v[3]}</h2>${mediaList(videos,false)}${link('watch','Watch Online')}`],
  listen:[au[0],au[1],`<p class="reading">${au[2]}</p><h2 class="section-title">${au[3]}</h2>${mediaList(audio.slice(0,7),true)}
    <h2 class="section-title">${au[4]}</h2>${mediaList(audio.slice(7),true)}${link('watch','Watch Online')}`],
  contact:[ct[0],h.invitation,
    rows([[ct[1],[ct[2],ct[3]],directions],[ct[4],[],link('phone',ct[5])],[ct[6],[],link('email',ct[7])]])+link('prayer','Request Prayer')+contactForm],
  give:[g.title,g.lead,`<section class="giving">
    <div class="giving-banner"><div class="wrap">
      ${eyebrow(g.title)}
      <h1>${g.lead.replace('your support!', '<em>your support!</em>')}</h1>
      <div class="gift-action">${link('giving',icon('heart')+g.action,'btn','external')}<span>Opens FaithTeams in a new tab</span></div>
    </div></div>
    <div class="gift-intro wrap"><p>${g.intro}</p>
      <figure><blockquote>${g.quote[0]} ${g.quote[1]}</blockquote><figcaption>${g.quote[2]}</figcaption></figure>
    </div>
    <div class="gift-details"><div class="wrap">
      <h2>${g.other}</h2>
      ${paragraphs(g.body.slice(0,3))}
      <figure><figcaption>${g.body[3]}</figcaption><blockquote>${g.body[4]}</blockquote></figure>
      ${paragraphs(g.body.slice(5))}
      ${link('giving',icon('heart')+g.action,'btn','external')}
    </div></div>
  </section>`]
};
if(preview) {
  const views = {
    member: [
      ['My week','Sunday worship at 10 AM. Every Wednesday, a meal at 5:30 PM is followed by worship.'],
      ['My groups','See updates and meeting details shared with your own fellowship groups.'],
      ['My account','Update contact details, choose reminders, and sign out of shared devices.']
    ],
    staff: [
      ['Announcements','Draft a church update and choose who can see it before publishing.'],
      ['Events & sermons','Update an event or add a recording for the public website and app.'],
      ['Membership','Review access requests and manage group assignments with the appropriate permissions.']
    ]
  };
  const panel = role => `<div id="${role}-view" ${role==='staff'?'hidden':''}>
    ${Object.values(views[role]).map(([title,copy],i)=>`<details ${i===0?'open':''}><summary>${title}</summary><p>${copy}</p></details>`).join('')}
  </div>`;
  pages.login = ['Church app','Members and staff will use one login. Your account will determine which tools you can open.',
    `<section class="preview">
      <div class="preview-info"><h2>Login preview</h2><p>Sign-in isn’t connected yet. Explore the proposed member and staff views below. No personal information is collected here.</p></div>
      <div class="view-options" role="group" aria-label="Preview a role">
        <button type="button" aria-controls="member-view" aria-pressed="true">${icon('user')} Member</button>
        <button type="button" aria-controls="staff-view" aria-pressed="false">${icon('people')} Staff</button>
      </div>
      ${panel('member')}${panel('staff')}
    </section>`];
}
const file = id => (id === 'home' ? 'index' : id) + '.html';
const christmas = `<template id="christmas-invitation">
    <dialog class="christmas" aria-label="Christmas Sunday Service at Church at Garrett" aria-describedby="christmas-details">
      <div class="christmas-card">
        <button type="button" aria-label="Close invitation" autofocus>${icon('close')}</button>
        <picture>
          <source media="(max-width:660px) and (orientation:portrait)" srcset="assets/christmas-mobile.jpg">
          <img src="assets/christmas-sunday.jpg" alt="">
        </picture>
        <p id="christmas-details" hidden>Sunday, December 20, 2026 at 10 AM. ${address}.</p>
        <a href="#visit">Plan your visit ${icon('arrow')}</a>
      </div>
    </dialog>
  </template>`;
const pageNav = `<nav class="page-nav" aria-label="Page navigation"><div class="wrap">
  <a href="#home" data-back>${icon('arrow')}Back</a>
  <a href="#home">${icon('home')}Home</a>
</div></nav>`;
function writePage(id, variant='welcome') {
  const page = pages[id];
  const title = page ? page[0] + ' · Church at Garrett' : 'Church at Garrett · A Community Church in Garrett, Indiana';
  const description = (page ? page[1] : h.introduction).replaceAll('&','&amp;').replaceAll('"','&quot;');
  const content = id==='give' ? page[2] : page ? `<section class="interior wrap">${eyebrow('Church at Garrett')}<h1>${page[0]}</h1><p class="lead">${page[1]}</p>${page[2]}</section>` : {welcome, guide, community}[variant]+afterHero;
  const current = ['sermons','listen'].includes(id) ? 'watch' : id;
  const menu = header.replace(`href="#${current}"`,`aria-current="page" href="#${current}"`);
  const body = `<header>${menu}</header><noscript><nav class="plain-nav">${menuItems.map(([slug,name])=>link(slug,name,"","")).join("")}</nav></noscript>${drawer(current)}
  <main id="main" tabindex="-1">${page ? pageNav : ''}${content}</main>
  <footer>${footer}</footer>${id==='home' && variant==='welcome'?'\n  '+christmas:''}`.replace(/href="#([a-z]+)"/g,(_,slug)=>{
    if (slug!=='home' && !pages[slug]) throw new Error('Missing page '+slug);
    return 'href="'+(vercel ? route(slug) : file(slug))+'"';
  });
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  ${production ? `<link rel="canonical" href="${origin}${route(id)}">` : '<meta name="robots" content="noindex">'}
  <meta name="description" content="${description}">
  <title>${title}</title>
  <link rel="stylesheet" href="church.css">
  ${vercel?'<style>@view-transition{navigation:auto}</style>':''}
  <script src="church.js" defer></script>${id==='home' && variant==='welcome'?'\n  <link rel="stylesheet" href="assets/christmas.css">\n  <script src="assets/christmas.js" defer></script>':''}
  <noscript><style>body:has(.rail){padding:0}.rail,header{display:none}.plain-nav{display:flex;gap:18px;flex-wrap:wrap;padding:20px}</style></noscript>
</head>
<body class="${variant}${id==='home' && variant==='welcome'?' landing':''}">
  <a href="#main" class="skip">Skip to content</a>
  ${body}
</body>
</html>\n`;
  fs.writeFileSync(output+file(variant==='welcome'?id:variant),html);
}
for (const id of ['home',...Object.keys(pages)]) writePage(id);
if(vercel){
  fs.mkdirSync(output+'pwa',{recursive:true});
  const hash=require('node:crypto').createHash('sha256');
  const shell=fs.readFileSync('pwa/index.html','utf8');
  fs.writeFileSync(output+'my-church.html',shell);
  const demo=!process.env.CHURCH_GATEWAY_KEY || process.argv.includes('--demo');
  const account=require('./pwa/account.cjs');
  for(const page of ['signup','signin']){
    const signup=page==='signup';
    const markup=demo?account(signup):'<div class="account-links"><a href="/my-church">Continue to member sign-in →</a><a href="/">Church website</a></div>';
    const html=shell.replace('<title>MyChurchApp','<title>'+(signup?'Create account':'Sign in')+' · MyChurchApp')
      .replace(/<body>[\s\S]*?<dialog/,`<body class="account-page">
<div id="status" role="status"></div>
<main tabindex="-1">${markup}<noscript>Enable JavaScript to sign in.</noscript></main>
<dialog`);
    fs.writeFileSync(output+page+'.html',html);
  }
  const content='const church='+JSON.stringify({demo,links,address,welcome:h.message.split(' Take a look')[0].replace('"',''),videos,audio})+';';
  fs.writeFileSync(output+'pwa/content.js',content);
  hash.update(shell).update(content);
  for(const f of ['app.js','church.css','icon-192.png','icon-512.png','app.webmanifest']){
    const bytes=fs.readFileSync('pwa/'+f);
    fs.writeFileSync(output+'pwa/'+f,bytes);
    hash.update(bytes);
  }
  for(const f of ['chapel.jpg','tom.jpg','fonts/newsreader.woff2','fonts/dm-sans.woff2']) hash.update(fs.readFileSync('assets/'+f));
  const worker=fs.readFileSync('pwa/sw.js','utf8');
  fs.writeFileSync(output+'my-church-sw.js',worker.replace('__VERSION__',hash.update(worker).digest('hex').slice(0,16)));
  const urls = ['home',...Object.keys(pages)].map(id=>`  <url><loc>${origin}${route(id)}</loc></url>`);
  fs.writeFileSync(output+'sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>\n`);
  fs.writeFileSync(output+'robots.txt',production
    ? `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`
    : 'User-agent: *\nDisallow: /\n');
  fs.writeFileSync(output+'404.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Page not found · Church at Garrett</title>
<link rel="stylesheet" href="/church.css"></head><body>
<main class="interior wrap">${brand.replace('#home','/').replace('src="assets/','src="/assets/')}
<h1>Page not found</h1><p class="lead">This page may have moved. You can find service times and directions on our visit page.</p>
<div class="actions"><a class="btn" href="/visit">Plan Your Visit</a><a class="textlink" href="/">Return home</a></div></main></body></html>\n`);
}
if(!staging){
  writePage('home','guide');
  writePage('home','community');
}
