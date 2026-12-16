// In-process Apps Script adapters for tests only. No network or mail.
const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
function google(){
  const properties=new Map(), messages=[], sheets={}, cache=new Map();
  const key=crypto.randomBytes(32).toString('hex');
  properties.set('GATEWAY_KEY',key);
  const book={
    setSpreadsheetTimeZone(){},
    getSheetByName:name=>({
      getDataRange:()=>({getValues:()=>structuredClone(sheets[name])}),
      getRange:(row,col)=>({setValues:([values])=>{sheets[name][row-1].splice(col-1,values.length,...values);}}),
      appendRow:row=>sheets[name].push(row)
    })
  };
  const env={
    CacheService:{getScriptCache:()=>({get:key=>cache.get(key)||null,put:(key,value)=>cache.set(key,value)})},
    Date,JSON,console,ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>text})},
    PropertiesService:{getScriptProperties:()=>({
      getProperty:k=>properties.get(k),setProperty:(k,v)=>properties.set(k,v),
      deleteProperty:k=>properties.delete(k),getProperties:()=>Object.fromEntries(properties)
    })},
    SpreadsheetApp:{openById:()=>book,flush(){}},
    LockService:{getScriptLock:()=>({waitLock(){},hasLock:()=>true,releaseLock(){}})},
    MailApp:{getRemainingDailyQuota:()=>99,sendEmail:(email,subject,body)=>messages.push({email,code:body.match(/\d{6}/)[0]})},
    Utilities:{getUuid:crypto.randomUUID,DigestAlgorithm:{SHA_256:'sha256'},
      computeDigest:(alg,text)=>crypto.createHash(alg).update(text).digest(),base64EncodeWebSafe:b=>b.toString('base64url'),
      parseDate:value=>new Date(value+'-05:00')}
  };
  const schema=vm.runInNewContext(fs.readFileSync('google/Code.gs','utf8')+'\nSCHEMA',env);
  for(const [name,fields] of Object.entries(schema)) sheets[name]=[Array.from(fields)];
  sheets['Demo Accounts']=[['Email','Display name','Password hash','Created']];
  env.setup();
  const post=payload=>JSON.parse(env.doPost({postData:{contents:JSON.stringify(payload)}}));
  return {sheets,post,messages,key,properties,cache};
}
module.exports=google;
