// PRIVATE development gateway. No deployment mode or credential provisioning.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
export function createWebServer(coreOrigin) {
  const core=new URL(coreOrigin);
  if(core.protocol!=='http:'||core.hostname!=='127.0.0.1'||core.username||core.password||core.pathname!=='/'||core.search||core.hash)throw new Error('Core must be a private IPv4 loopback HTTP origin');
  return createServer(async(req,res)=>{
    const own='http://127.0.0.1:'+res.socket.localPort;
    res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if(req.headers.host!==new URL(own).host){res.writeHead(403);res.end();return;}
    try {
      if(req.url.startsWith('/api/')){
        const path=req.url.slice(4);
        const pathname=new URL(path,own).pathname;
        const existing=/^\/(?:session|retailers|captures\/resolve|watches(?:\/[a-f0-9-]{36})?)$/.test(pathname)&&['GET','POST','PATCH','DELETE'].includes(req.method);
        const metadata=(pathname==='/wallet'&&['GET','POST'].includes(req.method))||(/^\/wallet\/[a-f0-9-]{36}$/.test(pathname)&&req.method==='PATCH')||(pathname==='/alerts'&&req.method==='GET');
        if(!existing&&!metadata){res.writeHead(404);res.end();return;}
        if(req.method!=='GET'&&req.headers.origin!==own){res.writeHead(403);res.end();return;}
        let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>65536){res.writeHead(413);res.end();return;}chunks.push(chunk);}
        const headers={};for(const key of ['authorization','content-type','idempotency-key','if-match'])if(req.headers[key])headers[key]=req.headers[key];
        const upstream=await fetch(core.origin+path,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined,redirect:'error',signal:AbortSignal.timeout(10000)});
        res.setHeader('Content-Type','application/json; charset=utf-8');res.statusCode=upstream.status;res.end(Buffer.from(await upstream.arrayBuffer()));return;
      }
      const assets={'/':'index.html','/app.js':'app.js','/app.css':'app.css'};
      if(req.method!=='GET'||!assets[req.url]){res.writeHead(404);res.end();return;}
      res.setHeader('Content-Type',req.url.endsWith('.js')?'text/javascript':req.url.endsWith('.css')?'text/css':'text/html; charset=utf-8');
      res.end(await readFile(new URL('../dist/'+assets[req.url],import.meta.url)));
    }catch{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({code:'unavailable'}));}
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.env.SH_PRIVATE_DEV!=='1')throw new Error('Set SH_PRIVATE_DEV=1. This server is not qualified for public deployment.');
  const server=createWebServer(process.env.CORE_LOOPBACK_ORIGIN||'http://127.0.0.1:8787');
  server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>console.log('Private Basket client listening on IPv4 loopback'));
}
