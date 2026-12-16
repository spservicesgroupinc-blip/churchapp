const test=require('node:test'),assert=require('node:assert/strict');
const google=require('./google.cjs');
const gateway=require('../api/church.js');
test('standalone account pages initialize without the app header and submit credentials',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  for(const action of ['signup','signin']){
    const handlers={},calls=[];
    const element={addEventListener(){},querySelector:()=>null,close(){}};
    const document={
      body:{classList:{contains:name=>name==='account-page'},setAttribute(){},removeAttribute(){}},
      querySelector:selector=>['main','dialog','#status'].includes(selector)?element:null,
      addEventListener:(name,listener)=>{handlers[name]=listener;}
    };
    const data={email:'test@example.org',password:'test-only'};
    let redirect;
    vm.runInNewContext(fs.readFileSync('pwa/app.js','utf8'),{
      document,window:element,navigator:{},setInterval(){},church:{demo:true,videos:[],audio:[]},
      location:{replace:url=>{redirect=url;}},FormData:class{constructor(){return Object.entries(data);}},
      fetch:async(url,options)=>{
        calls.push([url,JSON.parse(options.body)]);
        return {ok:true,json:async()=>({demo:true,view:{me:{name:'Test'}}})};
      }
    });
    handlers.submit({preventDefault(){},target:{dataset:{action}}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(calls,[['/api/church',{action,data}]]);
    assert.equal(redirect,'/my-church');
  }
});
const db=google();
const {sheets,post,key,messages,properties}=db;
const a='anne@example.org', b='ben@example.org', s='staff@example.org';
sheets.Members.push([a,'Anne','member','North',''],[b,'Ben','member','South',''],[s,'Leader','staff','North','']);
const pass='test-staff-secret-12345';
properties.set('staff:'+s,pass);
const send=(action,token='',data={},extra={})=>post({key,action,data,token,originHash:'test',...extra});
function challenge(email){
  send('request','',{email},{pin:'001234'});
  assert.equal(messages.at(-1).email,email);
  return {email,code:messages.at(-1).code};
}
test('gateway rejects unauthorized origins and hides tokens',async t=>{
  const env={...process.env};
  t.after(()=>{process.env=env;});
  const headers={},res={setHeader:(k,v)=>headers[k]=v,status:n=>{res.code=n;return res;},json:value=>res.value=value};
  const req={method:'POST',headers:{host:'church.example','content-type':'application/json',origin:'https://other.example'},body:{action:'load'}};
  await gateway(req,res);assert.equal(res.code,403);
  req.headers.origin='https://church.example';
  const original=global.fetch;
  try{
    const mock=google();
    mock.sheets.Members.push([a,'Anne','member','','']);
    process.env.CHURCH_GATEWAY_KEY=mock.key;
    process.env.CHURCH_SCRIPT_URL='https://script.google.com/macros/s/test/exec';
    global.fetch=async(_,options)=>({ok:true,json:async()=>mock.post(JSON.parse(options.body))});
    req.body={action:'request',data:{email:a}};
    await gateway(req,res);assert.deepEqual(res.value,{ok:true});
    req.body={action:'verify',data:{email:a,code:mock.messages[0].code}};
    await gateway(req,res);assert.deepEqual(res.value,{seconds:259200});
    assert.match(headers['Set-Cookie'],/HttpOnly; SameSite=Strict; Secure/);
    req.headers.cookie=headers['Set-Cookie'].split(';')[0];
    req.body={action:'load'};await gateway(req,res);assert.equal(res.value.me.name,'Anne');
    req.body.action='logout';await gateway(req,res);assert.match(headers['Set-Cookie'],/Max-Age=0/);
    req.body.action='load';await gateway(req,res);assert.ok(res.value.expired);
  }finally{global.fetch=original;}
});
test('only the script URL is needed for demo signup, sign-out and password sign-in',async t=>{
  const env={...process.env},fetchBefore=global.fetch;
  t.after(()=>{process.env=env;global.fetch=fetchBefore;});
  delete process.env.CHURCH_GATEWAY_KEY;
  process.env.CHURCH_SCRIPT_URL='https://script.google.com/macros/s/test/exec';
  const db=google(),password='unique demo passphrase';
  const req={method:'POST',headers:{host:'church.example',origin:'https://church.example','content-type':'application/json'}};
  let sent;
  global.fetch=async(url,options)=>{
    sent=JSON.parse(options.body);
    return {ok:true,json:async()=>db.post(sent)};
  };
  async function call(action,data={}){
    req.body={action,data};
    const res={
      setHeader(name,value){if(name==='Set-Cookie') req.headers.cookie=value.split(';')[0];},
      status(){return this;},json(value){this.value=value;}
    };
    await gateway(req,res);
    return res.value;
  }
  assert.equal((await call('load')).view.me,null);
  assert.ok((await call('signup',{email:a,password:'short'})).error);
  const result=await call('signup',{email:' ANNE@EXAMPLE.ORG ',password,role:'staff'});
  assert.equal(result.view.me.name,'Anne');
  assert.equal(result.view.me.staff,false);
  assert.equal(sent.key,undefined);
  assert.equal(sent.data.password,undefined);
  assert.equal(db.sheets['Demo Accounts'][1][0],a);
  assert.ok(!JSON.stringify(db.sheets).includes(password));
  assert.ok(!JSON.stringify(db.sheets).includes(sent.data.proof));
  assert.ok((await call('load')).view.me);
  assert.equal((await call('logout')).view.me,null);
  assert.equal((await call('load')).view.me,null);
  assert.ok((await call('signup',{email:a,password})).error);
  assert.ok((await call('signin',{email:a,password:'wrong password'})).error);
  assert.equal((await call('signin',{email:a,password})).view.me.name,'Anne');
  assert.equal(db.sheets['Demo Accounts'].length,2);
  assert.equal(db.sheets.Members.length,1);
  assert.equal(db.messages.length,0);
});
test('email approval, one-use codes and staff key',()=>{
  assert.ok(post({action:'load'}).error);
  assert.ok(send('request','',{email:'unknown@example.org'}).ok);
  assert.equal(messages.length,0);
  for(const [email,newToken] of [[a,'A'],[b,'B'],[s,'S']]){
    const data=challenge(email);
    if(email===s){
      assert.ok(send('verify','',data,{newToken}).staffKeyRequired);
      data.staffKey=pass;
    }
    assert.ok(send('verify','',data,{newToken}).seconds);
    assert.ok(send('verify','',data,{newToken:'other'}).error);
  }
});
test('group isolation, prayer acknowledgment and reply audiences',()=>{
  const prayer={kind:'Prayer',body:'=1+1',audience:'Group: North'};
  assert.ok(send('post','A',prayer).ok);
  const item=send('load','A').posts[0];
  assert.equal(item.body,"'=1+1");
  assert.ok(send('post','B',{parent:item.id,body:'test'}).error);
  assert.ok(send('pray','B',{id:item.id}).error);
  assert.ok(send('post','A',{parent:item.id,audience:'Public',body:'test'}).ok);
  assert.ok(send('pray','A',{id:item.id}).ok);
  assert.ok(send('pray','A',{id:item.id}).ok);
  assert.equal(sheets.Prayers.length,2);
  assert.equal(send('load','B').posts.length,0);
  assert.equal(send('load').posts.length,0);
  assert.equal(send('load','A').posts.length,2);
  assert.ok(send('post','A',{...prayer,audience:'Public'}).error);
  assert.ok(send('post','A',{...prayer,kind:'Alert'}).error);
  assert.ok(send('post','S',{...prayer,kind:'Alert',audience:'Public'}).ok);
  assert.equal(send('load').posts.length,1);
});
test('staff publishing, private notes and role changes',()=>{
  const event={title:'Meal',audience:'Group: North',starts:'2027-01-06T17:30'};
  assert.ok(send('event','A',event).error);
  assert.ok(send('event','S',event).ok);
  assert.equal(send('load','A').events.length,1);
  assert.equal(send('load','B').events.length,0);
  assert.ok(send('sermon','S',{title:'Hope',link:'https://example.org/watch',date:'2026-12-06'}).ok);
  assert.equal(send('load').sermons.length,1);
  for(const body of ['first','second']) assert.ok(send('note','A',{id:'x',body}).ok);
  assert.deepEqual(send('load','A').notes,[['x','second']]);
  assert.deepEqual(send('load','B').notes,[]);
  sheets.Members[3][2]='member';
  assert.ok(send('event','S',event).expired);
  sheets.Members[1][2]='inactive';
  assert.ok(send('load','A').expired);
});
test('codes lock after five attempts',()=>{
  const db=google();
  db.sheets.Members.push([a,'Name','member','','']);
  const call=(action,code)=>db.post({key:db.key,action,data:{email:a,code},pin:'123456',newToken:'t'});
  assert.ok(call('request').ok);
  for(let i=0;i<5;i++) assert.ok(call('verify','909090').error);
  assert.ok(call('verify','123456').error);
});
test('demo PINs, sample data and role changes stay separate from real records',()=>{
  const db=google(), space='a'.repeat(64), member='b'.repeat(64), staff='c'.repeat(64);
  const original=structuredClone(db.sheets);
  const call=(action,token='',data={},extra={})=>db.post({demo:true,action,space,token,data,...extra});
  assert.ok(call('request','',{email:a}).error);
  assert.ok(call('demoLogin','',{pin:'0000'},{newToken:staff}).error);
  assert.equal(call('load').view.posts.length,0);
  assert.equal(call('demoLogin','',{pin:'1234'},{newToken:member}).view.me.staff,false);
  assert.ok(call('event',member,{title:'Test',starts:'2027-01-09T09:00',audience:'Members'}).error);
  assert.ok(call('pray',member,{id:'prayer'}).view.posts[0].prayed);
  assert.ok(call('post',member,{body:'Test reply',parent:'prayer'}).view.posts[0].parent);
  assert.deepEqual(call('note',member,{id:'one',body:'Sample'}).view.notes,[['one','Sample']]);
  const switched=call('demoLogin',member,{pin:'5678'},{newToken:staff}).view;
  assert.ok(switched.me.staff);
  assert.deepEqual(switched.notes,[]);
  assert.equal(switched.posts[0].body,'Test reply');
  assert.ok(call('load',member).expired);
  assert.ok(call('load',staff,{},{space:'d'.repeat(64)}).expired);
  assert.equal(call('event',staff,{title:'Test',starts:'2027-01-09T09:00',audience:'Public'}).view.events.length,1);
  assert.equal(call('logout',staff).view.me,null);
  assert.ok(call('load',staff).expired);
  assert.equal(call('load').view.events.length,1);
  assert.equal(call('load','',{},{space:'d'.repeat(64)}).view.events.length,0);
  assert.deepEqual(db.sheets,original);
  assert.equal(db.properties.size,1);
  assert.equal(db.messages.length,0);
});
