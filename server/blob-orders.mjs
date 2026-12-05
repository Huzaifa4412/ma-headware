import {createHmac,timingSafeEqual} from 'node:crypto';
import {Readable} from 'node:stream';
import {get,put,list,BlobPreconditionFailedError} from '@vercel/blob';
import {prepareCheckout,OrderError,hash} from './order-rules.mjs';

const prefix='orders/';
const orderPath=id=>prefix+id+'.json';
const writeOptions={access:'private',addRandomSuffix:false,contentType:'application/json'};

export function openBlobOrders(secret,{blobGet=get,blobPut=put,blobList=list}={}){
  if(!secret||secret.length<32)throw new Error('A deployment signing secret is required.');
  const sign=(purpose,value)=>createHmac('sha256',secret).update(purpose+':'+value).digest('hex');
  const receiptToken=id=>sign('receipt',id);
  async function read(id){
    const result=await blobGet(orderPath(id),{access:'private',useCache:false});
    if(!result)return null;
    if(result.statusCode!==200||!result.stream)throw new Error('The order could not be read.');
    return {record:await new Response(result.stream).json(),etag:result.blob.etag};
  }
  async function find(id){
    const value=await read(id);
    if(!value)throw new OrderError('Order not found.',404);
    return value;
  }
  function replay(row,digest){
    if(row.digest!==digest)throw new OrderError('This checkout request was already used. Review your order and start a new checkout.',409);
    return {order:row.order,receiptToken:receiptToken(row.order.id),replayed:true};
  }
  async function create(input,catalog,key){
    const {digest,buildOrder}=prepareCheckout(input,catalog,key);
    const id='MA-'+sign('checkout',key).slice(0,32).toUpperCase();
    const existing=await read(id);
    if(existing)return replay(existing.record,digest);
    const order=buildOrder(id);
    try{
      await blobPut(orderPath(id),JSON.stringify({digest,order}),{...writeOptions,allowOverwrite:false});
    }catch(error){
      // A concurrent request or a lost write response can leave the order available for replay.
      const saved=await read(id);
      if(!saved)throw error;
      return replay(saved.record,digest);
    }
    return {order,receiptToken:receiptToken(id),replayed:false};
  }
  async function getOrder(id,token){
    const {record}=await find(id);
    if(!/^[a-f0-9]{64}$/.test(token)||!timingSafeEqual(Buffer.from(receiptToken(id)),Buffer.from(token))) {
      throw new OrderError('This order link needs its private receipt key.',403);
    }
    return record.order;
  }
  async function patch(id,changes){
    for(let attempt=0;attempt<5;attempt++){
      const {record,etag}=await find(id);
      const values=typeof changes==='function'?changes(record.order):changes;
      const updated={...record.order,...values};
      try{
        await blobPut(orderPath(id),JSON.stringify({...record,order:updated}),{...writeOptions,allowOverwrite:true,ifMatch:etag});
        return updated;
      }catch(error){
        if(!(error instanceof BlobPreconditionFailedError))throw error;
      }
    }
    throw new OrderError('Another update changed this order. Please try again.',409);
  }
  async function listOrders(){
    let cursor, newest=[];
    do{
      const result=await blobList({prefix,limit:100,cursor});
      const ids=result.blobs.map(row=>row.pathname.slice(prefix.length,-5));
      for(let start=0;start<ids.length;start+=10){
        const rows=await Promise.all(ids.slice(start,start+10).map(read));
        newest=newest.concat(rows.flatMap(value=>value?[value.record.order]:[]))
          .sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,200);
      }
      cursor=result.hasMore?result.cursor:undefined;
    }while(cursor);
    return newest;
  }
  async function writeProof(id,bytes,type){
    const key='payment-proofs/'+id+'/'+hash(bytes);
    await blobPut(key,bytes,{access:'private',addRandomSuffix:false,allowOverwrite:true,contentType:'image/'+type});
    return key;
  }
  async function readProof(id){
    const {record:{order}}=await find(id);
    if(!order.hasProof||!order.proofPath)throw new OrderError('Receipt not found.',404);
    const blob=await blobGet(order.proofPath,{access:'private',useCache:false});
    if(blob?.statusCode!==200||!blob.stream)throw new OrderError('Receipt not found.',404);
    return {stream:Readable.fromWeb(blob.stream),type:order.proofType};
  }
  return {create,get:getOrder,patch,list:listOrders,writeProof,readProof};
}
