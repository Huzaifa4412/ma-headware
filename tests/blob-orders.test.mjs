import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {BlobPreconditionFailedError} from '@vercel/blob';
import {openBlobOrders} from '../server/blob-orders.mjs';
import {getCatalog} from '../server/catalog.mjs';

test('private Blob orders retain one receipt across retries and merge concurrent updates',async()=>{
  const files=new Map();
  let revision=0;
  const mock={
    async blobGet(key,options){
      assert.equal(options.access,'private');
      assert.equal(options.useCache,false);
      const record=files.get(key);
      return record?{statusCode:200,blob:{etag:record.etag},stream:new Response(record.value).body}:null;
    },
    async blobPut(key,value,options){
      assert.equal(options.access,'private');
      const record=files.get(key);
      if(options.ifMatch!==undefined&&options.ifMatch!==record?.etag)throw new BlobPreconditionFailedError();
      if(record&&!options.allowOverwrite)throw new Error('Blob already exists');
      files.set(key,{value,etag:String(++revision)});
    },
    async blobList({prefix}){
      return {blobs:[...files.keys()].filter(key=>key.startsWith(prefix)).map(pathname=>({pathname})),hasMore:false};
    }
  };
  const signingKey='locally-generated-test-only-signing-key';
  const first=openBlobOrders(signingKey,mock);
  const another=openBlobOrders(signingKey,mock);
  const catalog=await getCatalog();
  const payload={customer:{name:'Test shopper',phone:'03001234567',address:'Test-only address, 123 test street',city:'Karachi',province:'Sindh'},items:[{id:'navy',quantity:1}],paymentMethod:'cod'};
  const requestId=randomUUID();
  const results=await Promise.all([first.create(payload,catalog,requestId),another.create(payload,catalog,requestId)]);
  assert.equal(results.filter(result=>!result.replayed).length,1);
  const {order,receiptToken}=results[0];
  assert.equal(results[1].order.id,order.id);
  assert.equal(results[1].receiptToken,receiptToken);
  await assert.rejects(()=>another.create({...payload,note:'Different request'},catalog,requestId),{status:409});
  await assert.rejects(()=>another.get(order.id,'bad key'),{status:403});
  const proof=Buffer.from('Test proof bytes');
  const proofPath=await first.writeProof(order.id,proof,'png');
  await Promise.all([
    first.patch(order.id,{status:'confirmed'}),
    another.patch(order.id,{hasProof:true,proofType:'png',proofPath})
  ]);
  const saved=await another.get(order.id,receiptToken);
  assert.equal(saved.status,'confirmed');
  assert.equal(saved.hasProof,true);
  assert.equal((await first.list()).length,1);
  const {stream,type}=await another.readProof(order.id);
  const bytes=[];
  for await(const chunk of stream)bytes.push(chunk);
  assert.equal(type,'png');
  assert.deepEqual(Buffer.concat(bytes),proof);
});
