// Same-origin boundary. Only this server and Apps Script know the gateway key.
const {randomBytes,randomInt,createHmac}=require('node:crypto');
module.exports=async function church(req,res){
  res.setHeader('Cache-Control','private, no-store');
  const fail=(status,error)=>res.status(status).json({error});
  const origin=req.headers.origin;
  const host=req.headers.host;
  const local=/^localhost:\d+$/.test(host);
  if(req.method!=='POST' || origin!==(local?'http://':'https://')+host ||
      !/^application\/json\b/i.test(req.headers['content-type']||'')) return fail(403,'Use the My Church app.');
  const demo=process.env.CHURCH_DEMO==='1';
  const cookieName=demo?'__Host-churchDemo':'__Host-myChurch';
  const cookie=(token,seconds)=>res.setHeader('Set-Cookie',
    cookieName+'='+token+'; Max-Age='+seconds+'; HttpOnly; SameSite=Strict; Secure; Path=/');
  const {action,data={}}=req.body||{};
  const auth=demo?['demoLogin']:['request','verify'];
  if(!['load',...auth,'logout','post','pray','event','note','sermon'].includes(action)
    || !data || typeof data!=='object' || Array.isArray(data) || JSON.stringify(data).length>9000) return fail(400,'Check your request.');
  if(action==='logout' && !demo) cookie('',0);
  const url=process.env.CHURCH_SCRIPT_URL, key=process.env.CHURCH_GATEWAY_KEY;
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)||(!demo && (!key||key.length<32)))
    return fail(503,'Member access is awaiting church setup. You can still browse as a guest.');
  const cookies=req.headers.cookie||'';
  const session=cookies.match(/(?:^|;\s*)__Host-churchDemo=([a-f0-9]{64})\.([a-f0-9]{64})?(?:;|$)/);
  const space=session?.[1]||randomBytes(32).toString('hex');
  const token=demo ? session?.[2]||'' : cookies.match(/(?:^|;\s*)__Host-myChurch=([a-f0-9]{64})(?:;|$)/)?.[1]||'';
  const payload=demo?{demo:true,action,data,token,space}:{key,action,data,token};
  if(demo && action==='logout') cookie(space+'.',21600);
  if(action==='request'){
    payload.pin=String(randomInt(1000000)).padStart(6,'0');
    const ip=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'local';
    payload.originHash=createHmac('sha256',key).update(ip).digest('hex');
  }
  if(action==='verify' || action==='demoLogin') payload.newToken=randomBytes(32).toString('hex');
  try {
    const result=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify(payload),redirect:'follow',signal:AbortSignal.timeout(24000)});
    if(!result.ok) throw Error();
    const value=await result.json();
    if(value.expired) cookie('',0);
    if(demo && !value.error){
      if(!value.demo || !value.view) throw Error();
      if(action==='demoLogin' && value.view.me) cookie(space+'.'+payload.newToken,21600);
      return res.status(200).json(value);
    }
    if(action==='verify' && [28800,259200].includes(value.seconds)) cookie(payload.newToken,value.seconds);
    res.status(200).json(value);
  } catch {
    return fail(502,'Couldn’t reach the church. Check your connection and try again.');
  }
};
