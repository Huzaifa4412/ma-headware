import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {createApi} from './api.mjs';
import {openOrderStore,OrderError} from './orders.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const production=process.argv.includes('--production');
const port=Number(process.env.PORT||5174);
const host=process.env.HOST||'127.0.0.1';
const dataDir=path.resolve(root,process.env.ORDER_DATA_DIR||'data');
const store=openOrderStore(dataDir);
const vite=production?null:await import('vite').then(v=>v.createServer({root,server:{middlewareMode:true,fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/data/**','**/.receipt-secret','**/server/**','**/scripts/**','**/studio/**','**/research/**']}},appType:'spa'}));
const api=createApi({
  sessionSecret:randomBytes(32).toString('hex'),
  store:{
    ...store,
    async writeProof(id,bytes,type){
      const key=id+'-'+randomBytes(16).toString('hex');
      await fs.mkdir(path.join(dataDir,'proofs'),{recursive:true});
      await fs.writeFile(path.join(dataDir,'proofs',key),bytes,{mode:0o600});
      return key;
    },
    async readProof(id){
      const order=store.list().find(value=>value.id===id);
      if(!order?.hasProof)throw new OrderError('Receipt not found.',404);
      const target=path.join(dataDir,'proofs',order.proofPath||order.id);
      await fs.access(target).catch(()=>{throw new OrderError('Receipt not found.',404)});
      return {stream:createReadStream(target),type:order.proofType};
    }
  }
});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('X-Frame-Options','DENY');
  try{
    const url=new URL(req.url,'http://'+req.headers.host);
    if(url.pathname.startsWith('/api/'))return api(req,res);
    if(['/admin','/checkout','/cart'].includes(url.pathname)||url.pathname.startsWith('/order/'))res.setHeader('X-Robots-Tag','noindex, nofollow');
    if(vite)return vite.middlewares(req,res,()=>{res.writeHead(404);res.end('Not found');});
    const publicRoot=path.join(root,'dist'),relative=decodeURIComponent(url.pathname);
    const target=path.resolve(publicRoot,'.'+relative);
    if(!target.startsWith(publicRoot+path.sep)&&target!==publicRoot)throw new OrderError('Not found.',404);
    let file=target;
    try{if(!(await fs.stat(file)).isFile())file=path.join(publicRoot,'index.html');}catch{file=path.join(publicRoot,'index.html');}
    const bytes=await fs.readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':file.includes(path.sep+'assets'+path.sep)?'public,max-age=31536000,immutable':'no-cache'});res.end(bytes);
  }catch(error){if(!res.headersSent)res.writeHead(error.status||500);res.end('The storefront could not complete this request.');}
});
server.listen(port,host,()=>console.log('MA Headware: http://'+host+':'+port+' / '+(production?'production':'development')));
function shutdown(){server.close(()=>{store.close();vite?.close();process.exit(0);});}
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
