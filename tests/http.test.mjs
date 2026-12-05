import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomBytes,randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('HTTP checkout, durable receipts, private uploads and merchant verification',async()=>{
  const password=randomBytes(20).toString('hex');
  const child=spawn(process.execPath,['server/index.mjs','--production'],{cwd:root,env:{...process.env,PORT:'5197',HOST:'127.0.0.1',MA_TEST_ORDERS:"1",ORDER_ENCRYPTION_KEY:"a".repeat(64),ADMIN_PASSWORD:password,SANITY_PROJECT_ID:''},stdio:['ignore','pipe','pipe']});
  const base='http://127.0.0.1:5197';let log='';child.stdout.on('data',b=>log+=b);child.stderr.on('data',b=>log+=b);
  async function request(url,method='GET',data,headers={}){
    const response=await fetch(base+url,{method,headers:{'Content-Type':'application/json',...headers},body:data===undefined?undefined:JSON.stringify(data)});
    const body=await response.json().catch(()=>null);return {response,body};
  }
  try{
    let ready=false;for(let i=0;i<50;i++){try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break}}catch{}await new Promise(resolve=>setTimeout(resolve,100));}
    assert.ok(ready,log);
    const payload={customer:{name:'Integration Test',phone:'03001234567',address:'Test-only address, 123 test street',city:'Karachi',province:'Sindh'},items:[{id:'navy',quantity:1}],paymentMethod:'easypaisa'};
    const key=randomUUID();
    const first=await request('/api/orders','POST',payload,{'Idempotency-Key':key});
    assert.equal(first.response.status,201);assert.equal(first.body.order.paymentStatus,'awaiting-transfer');
    const {order,receiptToken}=first.body;
    const replay=await request('/api/orders','POST',payload,{'Idempotency-Key':key});assert.equal(replay.body.order.id,order.id);
    assert.equal((await request('/api/orders/'+order.id)).response.status,403);
    assert.equal((await request('/api/orders/'+order.id,'GET',undefined,{Authorization:'Bearer '+receiptToken})).response.status,200);
    const fake=await request('/api/orders/'+order.id+'/payment','POST',{image:'data:image/png;base64,'+Buffer.from('<script>not an image</script>').toString('base64')},{Authorization:'Bearer '+receiptToken});
    assert.equal(fake.response.status,400);
    const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aBc0AAAAASUVORK5CYII=';
    const proof=await request('/api/orders/'+order.id+'/payment','POST',{reference:'QA-REFERENCE',image:'data:image/png;base64,'+png},{Authorization:'Bearer '+receiptToken});
    assert.equal(proof.response.status,200);assert.equal(proof.body.order.paymentStatus,'awaiting-verification');assert.equal(proof.body.order.hasProof,true);
    assert.equal((await request('/api/admin/orders')).response.status,401);
    const login=await request('/api/admin/login','POST',{password});assert.equal(login.response.status,200);
    const cookie=login.response.headers.get('set-cookie').split(';')[0];
    const list=await request('/api/admin/orders','GET',undefined,{Cookie:cookie});assert.equal(list.body.orders.length,1);
    const reviewed=await request('/api/admin/orders/'+order.id,'PATCH',{paymentStatus:'verified',status:'confirmed',shipping:250},{Cookie:cookie});
    assert.equal(reviewed.body.order.paymentStatus,'verified');assert.equal(reviewed.body.order.total,1450);
    const image=await fetch(base+'/api/admin/orders/'+order.id+'/proof',{headers:{Cookie:cookie}});assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');
    const blocked=await request('/api/admin/orders/'+order.id,'PATCH',{paymentStatus:'verified'},{Cookie:cookie,Origin:'https://unrelated.example'});assert.equal(blocked.response.status,403);
    assert.equal((await request('/api/admin/logout','POST',undefined,{Cookie:cookie})).response.status,200);
    assert.equal((await request('/api/admin/orders','GET',undefined,{Cookie:cookie})).response.status,401);
    const page=await fetch(base+'/products/signature-cap-navy');assert.equal(page.status,200);assert.ok((await page.text()).includes('MA Headware'));
    assert.equal((await fetch(base+'/collections/velvet')).status,200);
    for(const pagePath of ['/missing-page','/products/missing-cap','/products/signature-cap-navy/extra','/collections/missing']){
      const missing=await fetch(base+pagePath);
      assert.equal(missing.status,404,pagePath);
      assert.equal(missing.headers.get('x-robots-tag'),'noindex');
    }
    const missingImage=await fetch(base+'/images/missing.jpg');
    assert.equal(missingImage.status,404);
    assert.match(missingImage.headers.get('content-type'),/^text\/plain/);
  }finally{
    const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited;
  }
});
