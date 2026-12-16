// Localhost only. Serve the compiled site and same-origin function without a Vercel project.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{parseEnv}=require('node:util');
const gateway=require('./api/church.js');
const port=Number(process.env.PORT||4317);
const demo=process.argv.includes('--demo');
if(demo){
  const google=require('./test/google.cjs')();
  process.env.CHURCH_GATEWAY_KEY=google.key;
  process.env.CHURCH_SCRIPT_URL='https://script.google.com/macros/s/local/exec';
  google.sheets.Members.push(['member@example.org','Jamie','member','North',''],['staff@example.org','Jordan','staff','North','']);
  google.properties.set('staff:staff@example.org','preview-key-local');
  global.fetch=async(_,opts)=>{
    const payload=JSON.parse(opts.body);
    const result=google.post(payload);
    if(payload.action==='request') console.log('Local preview code:',google.messages.at(-1)?.code);
    return {ok:true,json:async()=>result};
  };
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.webmanifest':'application/manifest+json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2'};
const root=path.resolve('dist');
http.createServer(async (req,res)=>{
  const fail=()=>{res.writeHead(404);res.end('Not found');};
  if(req.headers.host!=='localhost:'+port)return fail();
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/church' && req.method==='POST'){
    if(!demo && fs.existsSync('.env.local')){
      const settings=parseEnv(fs.readFileSync('.env.local','utf8'));
      for(const key of ['CHURCH_SCRIPT_URL','CHURCH_GATEWAY_KEY']){
        if(key in settings) process.env[key]=settings[key];
      }
    }
    let body='';
    req.setEncoding('utf8');
    for await(const piece of req){body+=piece;if(body.length>12000)return fail();}
    try{req.body=JSON.parse(body);}catch{return fail();}
    res.status=n=>{res.statusCode=n;return res;};
    res.json=data=>{res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));};
    return gateway(req,res);
  }
  if(req.method!=='GET' && req.method!=='HEAD')return fail();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index':url.pathname)+(path.extname(url.pathname)?'':'.html'));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return fail();
  for(const rule of require('./vercel.json').headers)if(rule.source===url.pathname||rule.source==='/(.*)'){
    for(const header of rule.headers)res.setHeader(header.key,header.value);
  }
  res.setHeader('Content-Type',mime[path.extname(file)]||'text/plain');
  res.end(fs.readFileSync(file));
}).listen(port,'127.0.0.1',()=>console.log('http://localhost:'+port+'/my-church'+(demo?' · In-memory demo only':'')));
