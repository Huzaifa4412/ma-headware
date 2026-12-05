import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {getCatalog,getProductBySlug} from './catalog.mjs';
import {openOrderStore,OrderError} from './orders.mjs';
import {sanityOrders} from './sanity-orders.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const production=process.argv.includes('--production');
const port=Number(process.env.PORT||5174);
const host=process.env.HOST||'127.0.0.1';
const orderStoreConfig={
  projectId:process.env.SANITY_PROJECT_ID,
  dataset:process.env.SANITY_ORDERS_DATASET,
  catalogDataset:process.env.SANITY_DATASET||'production',
  token:process.env.SANITY_ORDERS_TOKEN,
  apiVersion:process.env.SANITY_API_VERSION||'2026-12-01',
};
const testOrders=process.env.NODE_TEST_CONTEXT&&process.env.MA_TEST_ORDERS==='1';
const repository=testOrders
  ? (await import('../tests/memory-orders.mjs')).memoryOrders()
  : orderStoreConfig.token&&sanityOrders(orderStoreConfig);
const store=repository?openOrderStore(repository,process.env.ORDER_ENCRYPTION_KEY):null;
const vite=production?null:await import('vite').then(v=>v.createServer({root,server:{middlewareMode:true,fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/data/**','**/.receipt-secret','**/server/**','**/scripts/**','**/studio/**','**/research/**']}},appType:'spa'}));
const sessions=new Map(),limits=new Map();
const requiresLiveCatalog=production&&Boolean(process.env.SANITY_PROJECT_ID);
const sha=value=>createHash('sha256').update(value).digest();
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
async function body(req,max=6*1024*1024){let bytes=0,chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>max)throw new OrderError('This file is too large.',413);chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{throw new OrderError('Invalid request data.')}}
function rate(req,key,max=30){const bucket=key+':'+req.socket.remoteAddress;const now=Date.now();let value=limits.get(bucket);if(!value||value.until<now)value={count:0,until:now+900000};value.count++;limits.set(bucket,value);if(limits.size>10000)for(const[k,v]of limits)if(v.until<now)limits.delete(k);if(value.count>max)throw new OrderError('Too many attempts. Please wait a few minutes and try again.',429);}
function sameOrigin(req){if(!req.headers.origin)return;try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error()}catch{throw new OrderError('This request came from another website.',403)}}
function requireAdmin(req){
  const cookie=req.headers.cookie?.split(';').map(c=>c.trim()).find(c=>c.startsWith('ma_admin='))?.slice(9);
  const session=cookie&&sessions.get(cookie);
  if(!session||session<Date.now())throw new OrderError('Sign in to view orders.',401);
  return cookie;
}
function bearer(req){return req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):''}
async function isStorefrontRoute(pathname){
  if(['/','/shop','/cart','/checkout','/admin','/delivery','/privacy','/terms'].includes(pathname))return true;
  if(/^\/order\/MA-[A-Z0-9-]+$/.test(pathname))return true;
  const product=pathname.match(/^\/products\/([^/]+)$/);
  if(product)return Boolean(await getProductBySlug(product[1]));
  const collection=pathname.match(/^\/collections\/([^/]+)$/);
  if(!collection)return false;
  const {collections}=await getCatalog();
  return collections.some(({key})=>key===collection[1]);
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','same-origin');
  res.setHeader('X-Frame-Options','DENY');
  let url;
  try{
    url=new URL(req.url,'http://'+req.headers.host);
    if(['/admin','/checkout','/cart'].includes(url.pathname)||url.pathname.startsWith('/order/'))res.setHeader('X-Robots-Tag','noindex, nofollow');
    if(url.pathname.startsWith('/api/')){
      if(!['GET','HEAD'].includes(req.method))sameOrigin(req);
      if(req.method==='GET'&&url.pathname==='/api/catalog'){
        const catalog=await getCatalog();
        return json(res,200,{...catalog,checkoutAvailable:Boolean(store)&&(!requiresLiveCatalog||catalog.source==='sanity')});
      }
      const productRoute=url.pathname.match(/^\/api\/products\/([^/]+)$/);
      if(req.method==='GET'&&productRoute){
        let slugOrId;
        try{slugOrId=decodeURIComponent(productRoute[1]);}catch{throw new OrderError('Invalid product identifier.');}
        const payload=await getProductBySlug(slugOrId);
        if(!payload)throw new OrderError('Product not found.',404);
        return json(res,200,payload);
      }
      if(req.method==='GET'&&url.pathname==='/api/health')return json(res,200,{ok:true});
      if(!store&&/^\/api\/(?:orders|admin)(?:\/|$)/.test(url.pathname)){
        throw new OrderError('Order storage is temporarily unavailable.',503);
      }
      if(req.method==='POST'&&url.pathname==='/api/orders'){
        rate(req,'order');
        const input=await body(req,30000);
        const catalog=await getCatalog({fresh:true});
        const result=await store.create(input,catalog,req.headers['idempotency-key'],{requiresLiveCatalog});
        return json(res,result.replayed?200:201,result);
      }
      const receipt=url.pathname.match(/^\/api\/orders\/(MA-[A-Z0-9-]+)$/);
      if(req.method==='GET'&&receipt)return json(res,200,{order:await store.get(receipt[1],bearer(req))});
      const proof=url.pathname.match(/^\/api\/orders\/(MA-[A-Z0-9-]+)\/payment$/);
      if(req.method==='POST'&&proof){
        rate(req,'payment');const order=await store.get(proof[1],bearer(req));if(order.paymentMethod==='cod')throw new OrderError('Cash on delivery does not need a payment receipt.');
        if(order.paymentStatus==='verified')throw new OrderError('This payment has already been verified.',409);
        const data=await body(req);
        const reference=typeof data.reference==='string'?data.reference.trim().slice(0,100):'';
        let uploadedProof,proofType;
        if(data.image){
          const match=String(data.image).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\r\n]+)$/);
          if(!match)throw new OrderError('Upload a JPG, PNG or WebP image.');
          const bytes=Buffer.from(match[2],'base64');
          const valid=match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
          if(!valid||bytes.length>4*1024*1024||bytes.length<20)throw new OrderError('Use a valid receipt image smaller than 4 MB.');
          uploadedProof=await store.saveProof(order.id,bytes);
          proofType=match[1];
        }
        const updated=await store.patch(order.id,current=>{
          if(current.order.paymentStatus==='verified')throw new OrderError('This payment has already been verified.',409);
          const proof=uploadedProof||current.proof;
          if(!reference&&!proof)throw new OrderError('Add a transaction reference or a receipt screenshot.');
          return {proof,order:{transactionReference:reference,hasProof:Boolean(proof),proofType:proofType||current.order.proofType,paymentStatus:'awaiting-verification'}};
        });
        return json(res,200,{order:updated});
      }
      if(req.method==='POST'&&url.pathname==='/api/admin/login'){
        rate(req,'login',10);const data=await body(req,2000);
        const configured=process.env.ADMIN_PASSWORD;
        if(!configured)throw new OrderError('Set ADMIN_PASSWORD on the server before signing in.',503);
        if(!timingSafeEqual(sha(String(data.password||'')),sha(configured)))throw new OrderError('The password is incorrect.',401);
        const token=randomBytes(32).toString('hex');sessions.set(token,Date.now()+8*60*60*1000);
        res.setHeader('Set-Cookie','ma_admin='+token+'; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=28800'+(production&&req.headers['x-forwarded-proto']==='https'?'; Secure':''));
        return json(res,200,{ok:true});
      }
      if(url.pathname.startsWith('/api/admin/')){
        const session=requireAdmin(req);
        if(req.method==='POST'&&url.pathname==='/api/admin/logout'){
          sessions.delete(session);
          res.setHeader('Set-Cookie','ma_admin=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0');
          return json(res,200,{ok:true});
        }
        if(req.method==='GET'&&url.pathname==='/api/admin/orders')return json(res,200,{orders:await store.list()});
        const update=url.pathname.match(/^\/api\/admin\/orders\/(MA-[A-Z0-9-]+)$/);
        if(req.method==='PATCH'&&update){
          const data=await body(req,1000),patch={};
          if(data.status){if(!['awaiting-confirmation','confirmed','dispatched','completed','cancelled'].includes(data.status))throw new OrderError('Invalid order status.');patch.status=data.status;}
          if(data.paymentStatus){if(!['due-on-delivery','awaiting-transfer','awaiting-verification','verified'].includes(data.paymentStatus))throw new OrderError('Invalid payment status.');patch.paymentStatus=data.paymentStatus;}
          if(data.shipping!==undefined){
            if(!Number.isInteger(data.shipping)||data.shipping<0)throw new OrderError('Delivery charge must be a whole number.');
            patch.shipping=data.shipping;
          }
          const order=await store.patch(update[1],current=>({
            order:{
              ...patch,
              ...(patch.shipping!==undefined?{total:current.order.subtotal+patch.shipping}:{}),
            },
          }));
          return json(res,200,{order});
        }
        const file=url.pathname.match(/^\/api\/admin\/orders\/(MA-[A-Z0-9-]+)\/proof$/);
        if(req.method==='GET'&&file){const {bytes,type}=await store.getProof(file[1]);res.writeHead(200,{'Content-Type':'image/'+type,'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'"});return res.end(bytes);}
      }
      throw new OrderError('API route not found.',404);
    }
    if(vite)return vite.middlewares(req,res,()=>{res.writeHead(404);res.end('Not found');});
    const publicRoot=path.join(root,'dist');
    let relative;
    try{relative=decodeURIComponent(url.pathname);}catch{throw new OrderError('Invalid page URL.',400);}
    const target=path.resolve(publicRoot,'.'+relative);
    if(!target.startsWith(publicRoot+path.sep)&&target!==publicRoot)throw new OrderError('Not found.',404);
    const stat=await fs.stat(target).catch(error=>{
      if(error.code!=='ENOENT'&&error.code!=='ENOTDIR')throw error;
      return null;
    });
    let file=target,status=200;
    if(!stat?.isFile()){
      if(!await isStorefrontRoute(relative)){
        status=404;
        res.setHeader('X-Robots-Tag','noindex');
        if(/^\/(?:assets|images)\//.test(relative)||path.extname(relative)){
          res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8'});
          return res.end('Not found');
        }
      }
      file=path.join(publicRoot,'index.html');
    }
    const bytes=await fs.readFile(file);res.writeHead(status,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':file.includes(path.sep+'assets'+path.sep)?'public,max-age=31536000,immutable':'no-cache'});res.end(bytes);
  }catch(error){if(!res.headersSent)json(res,error.status||503,{error:error.status?error.message:'The store could not complete this request. Please try again. Your cart is still saved.'});else res.end();if(!error.status)console.error(error.message);}
});
server.listen(port,host,()=>console.log('MA Headware: http://'+host+':'+port+' / '+(production?'production':'development')));
function shutdown(){server.close(()=>{vite?.close();process.exit(0);});}
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
