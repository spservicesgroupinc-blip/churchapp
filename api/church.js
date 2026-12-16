// Same-origin boundary. Only this server and Apps Script know the gateway key.
const {randomBytes,randomInt,createHmac,scrypt}=require('node:crypto');
const derive=require('node:util').promisify(scrypt);
module.exports=async function church(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const fail=(status,error)=>res.status(status).json({error});
  const origin=req.headers.origin;
  const host=req.headers.host;
  const local=/^localhost:\d+$/.test(host);
  if(req.method!=='POST' || origin!==(local?'http://':'https://')+host ||
      !/^application\/json\b/i.test(req.headers['content-type']||'')) return fail(403,'Use the My Church app.');
  const demo=!process.env.CHURCH_GATEWAY_KEY;
  const cookieName=demo?'__Host-churchDemo':'__Host-myChurch';
  const cookie=(token,seconds)=>res.setHeader('Set-Cookie',
    cookieName+'='+token+'; Max-Age='+seconds+'; HttpOnly; SameSite=Strict; Secure; Path=/');
  const {action,data={}}=req.body||{};
  const auth=demo?['demoLogin','signup','signin']:['request','verify'];
  if(!['load',...auth,'logout','post','pray','event','note','sermon'].includes(action)
    || !data || typeof data!=='object' || Array.isArray(data) || JSON.stringify(data).length>9000) return fail(400,'Check your request.');
  if(action==='logout' && !demo) cookie('',0);
  const url=process.env.CHURCH_SCRIPT_URL?.trim(), key=process.env.CHURCH_GATEWAY_KEY;
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)||(!demo && (!key||key.length<32)))
    return fail(503,'Member access is awaiting church setup. You can still browse as a guest.');
  const cookies=req.headers.cookie||'';
  const session=cookies.match(/(?:^|;\s*)__Host-churchDemo=(u?)([a-f0-9]{64})\.([a-f0-9]{64})?(?:;|$)/);
  const account=action==='signup'||action==='signin';
  const space=(session?.[1] && action==='demoLogin' ? null : session?.[2])||randomBytes(32).toString('hex');
  const token=demo ? session?.[3]||'' : cookies.match(/(?:^|;\s*)__Host-myChurch=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
  const payload=demo?{demo:true,action,data,token,space}:{key,action,data,token};
  if(demo && action==='logout'){
    if(session?.[1]) cookie('',0);
    else cookie(space+'.',21600);
  }
  if(action==='request'){
    payload.pin=String(randomInt(1000000)).padStart(6,'0');
    const ip=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'local';
    payload.originHash=createHmac('sha256',key).update(ip).digest('hex');
  }
  if(action==='verify' || action==='demoLogin' || account) payload.newToken=randomBytes(32).toString('hex');
  try {
    if(account){
      const email=typeof data.email==='string'?data.email.trim().toLowerCase():'';
      if(email.length>254 || !/^[a-z0-9][a-z0-9._%+'-]*@[a-z0-9.-]+\.[a-z]{2,}$/.test(email))
        return fail(400,'Enter a valid email address.');
      if(typeof data.password!=='string'||data.password.length<8||data.password.length>128||!data.password.trim())
        return fail(400,'Use a password with 8 to 128 characters.');
      // Only the derived proof goes to Apps Script. Give each account its own sample data.
      const proof=await derive(data.password,'church-demo-v1:'+email,32,{N:32768,r:8,p:3,maxmem:64*1024*1024});
      payload.data={email,proof:proof.toString('hex')};
      payload.space=createHmac('sha256',proof).update('demo-space').digest('hex');
    }
    const result=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify(payload),redirect:'follow',signal:AbortSignal.timeout(24000)});
    if(!result.ok) throw Error();
    const value=await result.json();
    if(value.expired) cookie('',0);
    if(demo && !value.error){
      if(!value.demo || !value.view) throw Error();
      if((account || action==='demoLogin') && value.view.me) cookie((account?'u':'')+payload.space+'.'+payload.newToken,21600);
      return res.status(200).json(value);
    }
    if(action==='verify' && [28800,259200].includes(value.seconds)) cookie(payload.newToken,value.seconds);
    res.status(200).json(value);
  } catch {
    return fail(502,'Couldn’t reach the church. Check your connection and try again.');
  }
};
