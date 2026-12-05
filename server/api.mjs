import {randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {pipeline} from 'node:stream/promises';
import {getCatalog,getProductBySlug} from './catalog.mjs';
import {OrderError} from './order-rules.mjs';

const limits=new Map();
const sign=(key,value)=>createHmac('sha256',key).update(value).digest('hex');
const hour=60*60*1000;
function session(key){
  const value=(Date.now()+8*hour)+'.'+randomBytes(16).toString('hex');
  return value+'.'+sign(key,value);
}
function requireAdmin(req,key){
  const cookie=req.headers.cookie?.split(';').map(value=>value.trim()).find(value=>value.startsWith('ma_admin='))?.slice(9);
  const [expiry,nonce,signature]=cookie?.split('.')||[];
  if(!/^[0-9]{13}$/.test(expiry||'')||Number(expiry)<=Date.now()||!/^[a-f0-9]{32}$/.test(nonce||'')||!/^[a-f0-9]{64}$/.test(signature||'')||!timingSafeEqual(Buffer.from(signature),Buffer.from(sign(key,expiry+'.'+nonce)))) throw new OrderError('Sign in to view orders.',401);
}
const publicOrder=({proofPath,...order})=>order;
const sha=value=>createHash('sha256').update(value).digest();
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(body));}
async function body(req,max=6*1024*1024){let bytes=0,chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>max)throw new OrderError('This file is too large.',413);chunks.push(chunk);}try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{throw new OrderError('Invalid request data.')}}
function rate(req,key,max=30){const bucket=key+':'+(req.headers['x-vercel-forwarded-for']||req.socket.remoteAddress);const now=Date.now();let value=limits.get(bucket);if(!value||value.until<now)value={count:0,until:now+900000};value.count++;limits.set(bucket,value);if(limits.size>10000)for(const[k,v]of limits)if(v.until<now)limits.delete(k);if(value.count>max)throw new OrderError('Too many attempts. Please wait a few minutes and try again.',429);}
function sameOrigin(req){if(!req.headers.origin)return;try{if(new URL(req.headers.origin).host!==req.headers.host)throw Error()}catch{throw new OrderError('This request came from another website.',403)}}
function bearer(req){return req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):''}

export function createApi({store,mode='live',secureCookies=false,sessionSecret,maxProofBytes=4*1024*1024}){
  return async (req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','same-origin');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    try{
      const url=new URL(req.url,'http://'+req.headers.host);
      const pathname=url.pathname==='/api/index'&&url.searchParams.has('__ma_path')?'/api/'+url.searchParams.get('__ma_path'):url.pathname;
      if(!['GET','HEAD'].includes(req.method))sameOrigin(req);
      if(req.method==='GET'&&pathname==='/api/catalog'){return json(res,200,{...await getCatalog(),checkoutEnabled:mode==='live',maxProofBytes});}
      const productRoute=pathname.match(/^\/api\/products\/([^/]+)$/);
      if(req.method==='GET'&&productRoute){
        let slugOrId;
        try{slugOrId=decodeURIComponent(productRoute[1]);}catch{throw new OrderError('Invalid product identifier.');}
        const payload=await getProductBySlug(slugOrId);
        if(!payload)throw new OrderError('Product not found.',404);
        return json(res,200,payload);
      }
      if(req.method==='GET'&&pathname==='/api/health')return json(res,200,{ok:true,mode});
      if(mode!=='live')throw new OrderError('This preview is for browsing. Orders and payments are disabled.',503);
      if(req.method==='POST'&&pathname==='/api/orders'){
        rate(req,'order');const result=await store.create(await body(req,30000),await getCatalog({fresh:true}),req.headers['idempotency-key']);
        return json(res,result.replayed?200:201,{...result,order:publicOrder(result.order)});
      }
      const receipt=pathname.match(/^\/api\/orders\/(MA-[A-Z0-9-]+)$/);
      if(req.method==='GET'&&receipt)return json(res,200,{order:publicOrder(await store.get(receipt[1],bearer(req)))});
      const proof=pathname.match(/^\/api\/orders\/(MA-[A-Z0-9-]+)\/payment$/);
      if(req.method==='POST'&&proof){
        rate(req,'payment');const order=await store.get(proof[1],bearer(req));if(order.paymentMethod==='cod')throw new OrderError('Cash on delivery does not need a payment receipt.');
        if(order.paymentStatus==='verified')throw new OrderError('This payment has already been verified.',409);
        const data=await body(req,Math.ceil(maxProofBytes*4/3)+1024);
        const reference=typeof data.reference==='string'?data.reference.trim().slice(0,100):'';
        let proofPath,proofType;
        if(data.image){
          const match=String(data.image).match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=\r\n]+)$/);
          if(!match)throw new OrderError('Upload a JPG, PNG or WebP image.');
          const bytes=Buffer.from(match[2],'base64');
          const valid=match[1]==='png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):match[1]==='jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
          if(!valid||bytes.length>maxProofBytes||bytes.length<20)throw new OrderError('Use a valid receipt image within the upload limit.');
          proofType=match[1];
          proofPath=await store.writeProof(order.id,bytes,proofType);
        }
        const updated=await store.patch(order.id,current=>{
          if(current.paymentStatus==='verified')throw new OrderError('This payment has already been verified.',409);
          if(!reference&&!proofPath&&!current.hasProof)throw new OrderError('Add a transaction reference or a receipt screenshot.');
          return {transactionReference:reference,paymentStatus:'awaiting-verification',...(proofPath?{hasProof:true,proofType,proofPath}:{})};
        });
        return json(res,200,{order:publicOrder(updated)});
      }
      if(req.method==='POST'&&pathname==='/api/admin/login'){
        rate(req,'login',10);const data=await body(req,2000);
        const configured=process.env.ADMIN_PASSWORD;
        if(!configured)throw new OrderError('Set ADMIN_PASSWORD on the server before signing in.',503);
        if(!timingSafeEqual(sha(String(data.password||'')),sha(configured)))throw new OrderError('The password is incorrect.',401);
        const token=session(sessionSecret);
        res.setHeader('Set-Cookie','ma_admin='+token+'; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=28800'+(secureCookies?'; Secure':''));
        return json(res,200,{ok:true});
      }
      if(pathname.startsWith('/api/admin/')){
        requireAdmin(req,sessionSecret);
        if(req.method==='POST'&&pathname==='/api/admin/logout'){res.setHeader('Set-Cookie','ma_admin=; HttpOnly; SameSite=Strict; Path=/api/admin; Max-Age=0'+(secureCookies?'; Secure':''));return json(res,200,{ok:true});}
        if(req.method==='GET'&&pathname==='/api/admin/orders')return json(res,200,{orders:(await store.list()).map(publicOrder)});
        const update=pathname.match(/^\/api\/admin\/orders\/(MA-[A-Z0-9-]+)$/);
        if(req.method==='PATCH'&&update){
          const data=await body(req,1000),patch={};
          if(data.status){if(!['awaiting-confirmation','confirmed','dispatched','completed','cancelled'].includes(data.status))throw new OrderError('Invalid order status.');patch.status=data.status;}
          if(data.paymentStatus){if(!['due-on-delivery','awaiting-transfer','awaiting-verification','verified'].includes(data.paymentStatus))throw new OrderError('Invalid payment status.');patch.paymentStatus=data.paymentStatus;}
          if(data.shipping!==undefined){if(!Number.isInteger(data.shipping)||data.shipping<0)throw new OrderError('Delivery charge must be a whole number.');patch.shipping=data.shipping;}
          return json(res,200,{order:publicOrder(await store.patch(update[1],order=>({...patch,...(patch.shipping===undefined?{}:{total:order.subtotal+patch.shipping})})))});
        }
        const file=pathname.match(/^\/api\/admin\/orders\/(MA-[A-Z0-9-]+)\/proof$/);
        if(req.method==='GET'&&file){const {stream,type}=await store.readProof(file[1]);res.writeHead(200,{'Content-Type':'image/'+type,'Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'"});return await pipeline(stream,res);}
      }
      throw new OrderError('API route not found.',404);
    }catch(error){
      if(!res.headersSent)json(res,error.status||503,{error:error.status?error.message:'The store could not complete this request. Please try again. Your cart is still saved.'});
      else res.end();
      if(!error.status)console.error(error.name);
    }
  };
}
