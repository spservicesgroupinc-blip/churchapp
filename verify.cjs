// Fail closed if the public build includes a draft or depends on a missing file.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const config = require('./vercel.json');
const production = process.env.VERCEL_ENV === 'production';
const root = config.outputDirectory;
const slugs = ['index', 'about', 'beliefs', 'visit', 'calendar', 'contact', 'give', 'ministries', 'watch', 'listen', 'sermons'];
const pages = [...slugs, '404'].map(name => name+'.html');
const routes = new Set(slugs.map(s => s==='index' ? '/' : '/'+s));
const files = new Set(fs.readdirSync(root, {recursive:true}).map(name => name.replaceAll('\\','/')));
const read = name => fs.readFileSync(root+'/'+name, 'utf8');
const expected = new Set([...pages, 'robots.txt', 'sitemap.xml', 'church.js', 'church.css', 'assets', 'assets/fonts']);
routes.add('/my-church');
assert(read('my-church.html').includes('<header><a href="/">'),'My Church needs a link to the main site');
assert(read('pwa/app.js').includes('<a href="/">← Church website</a>'),'App menu needs a website link');
for(const page of ['signup','signin']){
  expected.add(page+'.html');
  const html=read(page+'.html');
  assert(html.includes('href="/"') && html.includes('href="/my-church"'),page+' needs both return links');
  if(read('pwa/content.js').includes('"demo":true')){
    assert(html.includes('data-action="'+page+'"'));
    assert.deepEqual([...html.matchAll(/<input [^>]*name="([^"]+)"/g)].map(m=>m[1]),['email','password']);
    assert(html.includes('href="/'+(page==='signup'?'signin':'signup')+'"'));
  }
}
for(const item of ['pwa','my-church.html','my-church-sw.js','pwa/church.css','pwa/app.js','pwa/content.js','pwa/app.webmanifest','pwa/icon-192.png','pwa/icon-512.png']) expected.add(item);
const manifest=JSON.parse(read('pwa/app.webmanifest'));
assert.equal(manifest.short_name,'MyChurchApp');
assert(read('my-church.html').includes('<title>MyChurchApp · Church at Garrett</title>'));
assert.equal(manifest.start_url,'/my-church');
assert.equal(manifest.scope,manifest.start_url);
assert(!read('my-church-sw.js').includes('__VERSION__'));
function checkReference(ref, source) {
  if (/^(?:https:|mailto:|tel:|#)/.test(ref) || routes.has(ref)) return;
  const name = ref.replace(/^\//,'');
  assert(files.has(name), source+' references a missing file or page: '+ref);
  assert(/^(?:pwa\/icon-192\.png|(?:church|assets\/christmas)\.(css|js)|assets\/[\w/-]+\.(?:jpg|jpeg|png|woff2))$/.test(name), 'Unexpected file reference: '+name);
  expected.add(name);
  if(name.endsWith('.woff2') && !name.endsWith('/italic.woff2')) expected.add(name.replace('.woff2','-LICENSE.txt'));
}
const sitemap = read('sitemap.xml');
const publicText = [];
for(const file of pages){
  const html = read(file);
  publicText.push(html.split('<body')[1].replace(/<\/?(?:a|em|strong)\b[^>]*>/g,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '));
  assert.equal(html.match(/<h1>/g)?.length, 1, file+' needs one main heading');
  assert(!/undefined|compare\.html|Login preview|login\.html/.test(html), file+' contains preview material');
  for(const [,ref] of html.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) checkReference(ref,file);
  assert.equal(html.includes('id="christmas-invitation"'),file==='index.html','Invitation belongs only on the homepage');
  if(file==='index.html'){
    const invitation=html.match(/<template id="christmas-invitation">([\s\S]*?)<\/template>/)[1];
    assert(invitation.includes('href="/visit"') && invitation.includes('assets/christmas-mobile.jpg'));
    assert(invitation.includes('December 20, 2026 at 10 AM'));
  }
  if(file==='404.html') continue;
  const appLinks=html.match(/<a class="login" href="\/my-church">.*?<\/a>/g)||[];
  assert.equal(appLinks.length,2,file+' needs the app in the rail and menu');
  for(const item of appLinks) assert(item.includes('pwa/icon-192.png') && item.includes('MyChurchApp<small>Member sign-in</small>'),file+' needs the member app label and icon');
  const route=file==='index.html' ? '/' : '/'+file.slice(0,-5);
  const url='https://churchatgarrett.org'+route;
  assert(sitemap.includes('<loc>'+url+'</loc>'), 'Missing sitemap entry: '+url);
  assert.equal(html.includes('content="noindex"'), !production, file+' indexing');
  assert.equal(html.includes('rel="canonical" href="'+url+'"'), production, file+' canonical URL');
}
const copy = require('./church-copy.json');
function verifyCopy(value){
  if(typeof value !== 'string') return Object.values(value).forEach(verifyCopy);
  assert(publicText.some(page=>page.includes(value.replace(/\s+/g,' '))), 'Missing church copy: '+value.slice(0,72));
}
verifyCopy(copy);
verifyCopy(require('./beliefs.json'));
const message = read('index.html').match(/<blockquote>(.*?)<\/blockquote>/s)[1].replace(/<[^>]+>/g,'');
assert.equal(message,copy.home.message,'Pastor message changed');
for(const [,ref] of read('church.css').matchAll(/url\(([^)]+)\)/g)) checkReference(ref,'church.css');
assert.deepEqual(files,expected,'Public artifacts differ from the referenced site files');
assert.equal(read('robots.txt').includes('Disallow: /'),!production);
for(const rule of config.redirects){
  assert(routes.has(rule.destination) && !routes.has(rule.source), 'Bad redirect '+rule.source);
}
console.log('Verified '+slugs.length+' public pages, 404, assets, redirects and '+(production?'production':'preview')+' indexing.');
