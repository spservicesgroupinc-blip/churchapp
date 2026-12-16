// My Church · Church at Garrett. Run setup once as the private workbook owner.
const DB = '1qipe7-gL9Va7jT9wG1YTtOKeEa9jtX3p6JHu7MuZmdo';
const SCHEMA = {"Members":["Email","Name","Role","Groups","MemberID"],"Posts":["ID","MemberID","Author","Kind","Audience","Body","Created","Parent"],"Events":["ID","Title","Starts","Audience"],"Sermons":["ID","Title","Link","Scripture","Date"],"Notes":["MemberID","Sermon","Note"],"Prayers":["MemberID","Post"]};
const HOUR = 3600000;

function setup() {
  const book = SpreadsheetApp.openById(DB);
  Object.keys(SCHEMA).forEach(name => table_(book,name));
  book.setSpreadsheetTimeZone('America/Indiana/Indianapolis');
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('GATEWAY_KEY')) {
    props.setProperty('GATEWAY_KEY',Utilities.getUuid()+Utilities.getUuid());
  }
  // Authorize delivery without sending a message.
  MailApp.getRemainingDailyQuota();
}

function table_(book, name) {
  const sheet = book.getSheetByName(name);
  const rows = sheet.getDataRange().getValues();
  if (JSON.stringify(rows.shift()) !== JSON.stringify(SCHEMA[name])) throw new Error('Check '+name+' columns');
  return {sheet,rows};
}
function digest_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value));
}
function cell_(value) {
  return /^[=+@'-]/.test(value) ? "'"+value : value;
}
function field_(value,max) {
  return typeof value==='string' && value.trim().length<=max ? value.trim() : '';
}
function error_(error) { return {error}; }

function doPost(e) {
  let result;
  const lock = LockService.getScriptLock();
  try {
    const p = JSON.parse(e.postData.contents);
    if (p.demo === true) {
      return ContentService.createTextOutput(JSON.stringify(demo_(p,lock))).setMimeType(ContentService.MimeType.JSON);
    }
    const store = PropertiesService.getScriptProperties();
    if (!p.key || p.key !== store.getProperty('GATEWAY_KEY')) throw new Error('gateway');
    const write = p.action!=='load';
    if (write) lock.waitLock(10000);
    result = request_(p,store,SpreadsheetApp.openById(DB));
    if (write) SpreadsheetApp.flush();
  } catch (err) {
    result = error_('Church updates are temporarily unavailable. Please try again.');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function request_(p, store, book) {
  const now = Date.now();
  const {action, data} = p;
  const expired = {expired:true,error:'Please sign in again.'};
  const denied = error_('You don’t have access to this item.');
  const invalid = error_('Check the details and try again.');
  const sessionKey = 'session:'+digest_(p.token||'');
  if (action==='logout') {
    store.deleteProperty(sessionKey);
    return {ok:true};
  }
  const read = key => JSON.parse(store.getProperty(key)||'null');
  const put = (key,x) => store.setProperty(key,JSON.stringify(x));
  if (action==='request' || action==='verify') {
    const email = field_(data.email,254).toLowerCase();
    if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) return invalid;
    const key = 'otp:'+digest_(email);
    const otp = read(key);
    const members = table_(book,'Members');
    const matches = members.rows.filter(row=>String(row[0]).trim().toLowerCase()===email);
    const row = matches.length===1 && ['member','staff'].includes(matches[0][2]) && matches[0][1] ? matches[0] : null;
    if (action==='request') {
      const props = store.getProperties();
      Object.keys(props).filter(k=>/^(otp|session|rate):/.test(k)).forEach(k=>{
        if (JSON.parse(props[k]).until<=now) store.deleteProperty(k);
      });
      const rateKey = 'rate:'+p.originHash;
      const rate = read(rateKey)||{count:0,until:now+HOUR};
      if (++rate.count>30) return error_('Too many requests. Try again later.');
      put(rateKey,rate);
      const sent = {ok:true};
      if (!row || (otp && (now-otp.sent<60000 || (otp.count>=5 && otp.until>now)))) return sent;
      if (!row[4]) {
        row[4]=Utilities.getUuid();
        members.sheet.getRange(members.rows.indexOf(row)+2,5).setValues([[row[4]]]);
      }
      put(key,{id:row[4],hash:digest_(p.key+email+p.pin),tries:0,sent:now,
        count:otp && otp.until>now ? otp.count+1 : 1,until:otp && otp.until>now ? otp.until : now+HOUR});
      try {
        MailApp.sendEmail(email,'Your My Church sign-in code',
          'Your Church at Garrett code is '+p.pin+'. It expires in 10 minutes. Do not share this code. If you did not request it, ignore this email.');
      } catch (err) { store.deleteProperty(key); throw err; }
      return sent;
    }
    const bad = error_('Check your code or request a new one. Codes expire after 10 minutes.');
    if (!row || !otp || otp.id!==row[4] || now-otp.sent>600000 || otp.tries>=5) return bad;
    otp.tries++;
    put(key,otp);
    if (!/^\d{6}$/.test(data.code) || digest_(p.key+email+data.code)!==otp.hash) return bad;
    if (row[2]==='staff') {
      const pass = store.getProperty('staff:'+email);
      if (!pass || pass.length<16 || pass!==data.staffKey) return {staffKeyRequired:true,error:'Enter your staff access key to finish signing in.'};
    }
    put(key,Object.assign(otp,{hash:'',tries:5}));
    const seconds = row[2]==='staff' ? 28800 : 259200;
    put('session:'+digest_(p.newToken),{id:row[4],email,role:row[2],until:now+1000*seconds});
    return {seconds};
  }

  const session = p.token && read(sessionKey);
  let me = null;
  if (p.token) {
    if (!session || session.until<=now) return expired;
    const users = table_(book,'Members').rows.filter(r=>r[4]===session.id);
    const row = users[0];
    if (users.length!==1 || String(row[0]).trim().toLowerCase()!==session.email || row[2]!==session.role) return expired;
    const groups = String(row[3]).split(',').map(x=>x.trim()).filter(Boolean).map(x=>'Group: '+x);
    me = {name:String(row[1]),staff:row[2]==='staff',groups};
  }
  if (!me && action!=='load') return expired;
  const canSee = scope => scope==='Public' || !!(me && (scope==='Members' || me.groups.includes(scope)));
  const uid = session && session.id;
  const posts = () => table_(book,'Posts').rows.filter(r=>r[0] && canSee(r[4]));
  const append = (name,row) => {
    table_(book,name).sheet.appendRow(row.map(cell_));
    return {ok:true};
  };
  const id = Utilities.getUuid();
  if (action==='load') {
    const prayers = me ? table_(book,'Prayers').rows.filter(r=>r[0]===uid).map(r=>r[1]) : [];
    const notes = me ? table_(book,'Notes').rows.filter(r=>r[0]===uid).map(r=>[r[1],r[2]]) : [];
    return {me,notes,
      posts:posts().reverse().map(([id,owner,author,kind,audience,body,created,parent])=>
        ({id,author,kind,audience,body,created,parent,prayed:prayers.includes(id)})),
      events:table_(book,'Events').rows.filter(r=>r[0] && canSee(r[3])).map(([id,title,starts,audience])=>({id,title,starts,audience})),
      sermons:table_(book,'Sermons').rows.filter(r=>r[0]).reverse().map(([id,title,link,scripture,date])=>({id,title,link,scripture,date}))};
  }
  if (action==='pray') {
    if (!posts().some(r=>r[0]===data.id && r[3]==='Prayer')) return denied;
    const t=table_(book,'Prayers');
    if (!t.rows.some(r=>r[0]===uid && r[1]===data.id)) t.sheet.appendRow([uid,data.id]);
    return {ok:true};
  }
  if (action==='note') {
    const sermon = field_(data.id,100);
    if (!sermon || typeof data.body!=='string' || data.body.length>4000) return invalid;
    const t=table_(book,'Notes');
    const index=t.rows.findIndex(r=>r[0]===uid && r[1]===sermon);
    const note=[uid,cell_(sermon),cell_(data.body.trim())];
    if (index<0) t.sheet.appendRow(note);
    else t.sheet.getRange(index+2,1,1,3).setValues([note]);
    return {ok:true};
  }
  const title = field_(data.title,130);
  if (action==='sermon' && me.staff) {
    const link = field_(data.link,1000);
    if (!title || !/^https:\/\/[a-z0-9.-]+\/\S+$/i.test(link) || !/^\d{4}-\d\d-\d\d$/.test(data.date)) return invalid;
    return append('Sermons',[id,title,link,field_(data.scripture,200),data.date]);
  }
  let {audience,kind,parent} = data;
  if (action==='post' && parent) {
    const original = posts().find(r=>r[0]===parent && !r[7] && r[4]!=='Public');
    if (!original) return denied;
    audience=original[4];
    kind='Reply';
  }
  if (!canSee(audience) || (audience==='Public' && !me.staff)) return denied;
  if (action==='event' && me.staff) {
    if (!title || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(data.starts)) return invalid;
    const date=Utilities.parseDate(data.starts,'America/Indiana/Indianapolis',"yyyy-MM-dd'T'HH:mm");
    return append('Events',[id,title,date.toISOString(),audience]);
  }
  if (action==='post') {
    const body = field_(data.body,2200);
    const notice = ['Announcement','Pastor','Alert'].includes(kind);
    if (!body || (notice && !me.staff) || (audience==='Public' && !notice)) return denied;
    if (!notice && !['Prayer','Need','Fellowship'].includes(kind) && !(parent && kind==='Reply')) return invalid;
    if (kind==='Fellowship' && !me.groups.includes(audience)) return denied;
    return append('Posts',[id,uid,me.name,kind,audience,body,new Date(now).toISOString(),parent||'']);
  }
  return denied;
}

// The demo uses a dedicated account sheet. All community activity is sample data.
function demoAccount_(action,data) {
  const {email,proof}=data;
  if (typeof email!=='string' || email.length>254 || !/^[a-z0-9][a-z0-9._%+'-]*@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
      || typeof proof!=='string' || !/^[a-f0-9]{64}$/.test(proof)) return error_('Check your email and password.');
  const sheet=SpreadsheetApp.openById(DB).getSheetByName('Demo Accounts');
  const rows=sheet.getDataRange().getValues();
  if (JSON.stringify(rows.shift())!==JSON.stringify(['Email','Display name','Password hash','Created'])) throw Error('Demo Accounts');
  const row=rows.find(r=>String(r[0]).trim().toLowerCase()===email);
  if (action==='signup') {
    if (row) return error_('This email already has an account. Sign in instead.');
    const name=email.split('@')[0].split(/[.+_-]/)[0].replace(/[0-9]+$/,'').slice(0,28) || 'Friend';
    const display=name.charAt(0).toUpperCase()+name.slice(1);
    const salt=Utilities.getUuid();
    sheet.appendRow([email,display,salt+':'+digest_(salt+proof),new Date().toISOString()]);
    SpreadsheetApp.flush();
    return {name:display};
  }
  const salt=row && String(row[2]).split(':')[0];
  if (!salt || row[2]!==salt+':'+digest_(salt+proof)) return error_('The email or password didn’t match. Please try again.');
  return {name:String(row[1])};
}

function demo_(p,lock) {
  const {action,space,token,data} = p;
  const valid = x => typeof x==='string' && /^[a-f0-9]{64}$/.test(x);
  const account=action==='signup'||action==='signin';
  const login=account||action==='demoLogin';
  if (!valid(space) || (login && !valid(p.newToken)) || !['load','demoLogin','signup','signin','logout','pray','note','event','post','sermon'].includes(action)
      || !data || JSON.stringify(data).length>9000) return error_('Invalid demo request.');
  const cache=CacheService.getScriptCache(), key='demo:'+space;
  if (action!=='load') lock.waitLock(10000);
  const saved=JSON.parse(cache.get(key)||'null');
  const now=Date.now();
  const rows=saved ? saved.rows : {
    Members:[['member@example.org','Jamie','member','North','member'],['staff@example.org','Jordan','staff','North','staff']],
    Posts:[
      ['welcome','staff','Jordan','Fellowship','Group: North','Who can help set the tables before our Wednesday meal?',new Date(now-86400000).toISOString(),''],
      ['need','staff','Jordan','Need','Members','We could use two more volunteers to welcome visitors on Sunday.',new Date(now-7200000).toISOString(),''],
      ['prayer','member','Jamie','Prayer','Members','Please pray for our students and teachers this week.',new Date(now-3600000).toISOString(),'']
    ], Events:[], Sermons:[], Notes:[], Prayers:[]
  };
  let session=saved && saved.session;
  if (login) {
    if (account) {
      const user=demoAccount_(action,data);
      if (user.error) return user;
      rows.Members[0]=[data.email,user.name,'member','North','member'];
    }
    const row=account||data.pin==='1234'?rows.Members[0]:data.pin==='5678'?rows.Members[1]:null;
    if (!row || !valid(p.newToken)) return error_('Check the four-digit demo PIN.');
    session={id:row[4],email:row[0],role:row[2],until:now+6*HOUR,hash:digest_(p.newToken)};
  } else if (token && (!valid(token) || !session || session.hash!==digest_(token) || session.until<=now)) {
    return {expired:true,error:'Your demo ended. Sign in again.'};
  } else if (action==='logout') {
    session=null;
  }
  const book={getSheetByName:name=>({
    getDataRange:()=>({getValues:()=>[SCHEMA[name],...rows[name]]}),
    appendRow:row=>rows[name].push(row),
    getRange:i=>({setValues:values=>{rows[name][i-2]=values[0];}})
  })};
  const store={getProperty:()=>JSON.stringify(session)};
  const current=login?p.newToken:action==='logout'?'':token;
  if (!login && !['load','logout'].includes(action)) {
    const result=request_({action,data,token:current},store,book);
    if (!result.ok) return result;
  }
  const view=request_({action:'load',data:{},token:current},store,book);
  if (action!=='load') {
    const value=JSON.stringify({rows,session});
    if (value.length>24000) return error_('This demo is full. Start a fresh demo in a private window.');
    cache.put(key,value,21600);
  }
  return {demo:true,view};
}
