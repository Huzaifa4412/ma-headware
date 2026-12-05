import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {openOrderStore} from '../server/orders.mjs';
import {memoryOrders} from './memory-orders.mjs';
import {products,collections,storeSettings} from '../src/data/catalog.js';
const catalog={products,collections,settings:storeSettings};
const input=()=>({customer:{name:'Checkout Test',phone:'03001234567',address:'Test address 123, test street',city:'Karachi',province:'Sindh',email:'test@example.invalid'},items:[{id:'navy',quantity:2}],paymentMethod:'cod'});
const secret='a'.repeat(64);
function fixture(fn){return fn(openOrderStore(memoryOrders(),secret));}
test('server computes prices, ignores submitted totals, and keeps unknown shipping pending',()=>fixture(async store=>{
  const value=input();value.total=1;value.items[0].price=1;
  const {order}=await store.create(value,catalog,randomUUID());
  assert.equal(order.subtotal,2400);assert.equal(order.total,null);assert.equal(order.shipping,null);assert.equal(order.paymentStatus,'due-on-delivery');
}));
test('replayed checkout returns the saved order; changing the same request ID is rejected',()=>fixture(async store=>{
  const key=randomUUID(),value=input(),first=await store.create(value,catalog,key),again=await store.create(value,catalog,key);
  assert.equal(again.order.id,first.order.id);assert.equal(again.receiptToken,first.receiptToken);assert.equal(again.replayed,true);assert.equal((await store.list()).length,1);
  const unavailable={...catalog,source:'local',settings:{...catalog.settings,paymentMethods:[]}};
  const options={requiresLiveCatalog:true};
  assert.equal((await store.create(value,unavailable,key,options)).order.id,first.order.id);
  await assert.rejects(()=>store.get(first.order.id),error=>error.status===403);
  await assert.rejects(()=>store.create(value,unavailable,randomUUID(),options),error=>error.status===503);
  value.items[0].quantity=1;await assert.rejects(()=>store.create(value,catalog,key),error=>error.status===409);
}));
test('unknown prices, sold out caps and invalid combined quantities cannot be ordered',()=>fixture(async store=>{
  const a=input();a.items=[{id:'velvet-camel',quantity:1}];await assert.rejects(()=>store.create(a,catalog,randomUUID()),/not confirmed/);
  const b=input();b.items=[{id:'navy',quantity:6},{id:'navy',quantity:6}];await assert.rejects(()=>store.create(b,catalog,randomUUID()),/unavailable/);
  const sold={...catalog,products:products.map(p=>({...p,stockStatus:'sold-out'}))};await assert.rejects(()=>store.create(input(),sold,randomUUID()),/no longer available/);
  const limit={...catalog,products:products.map(p=>({...p,stockQuantity:1}))};await assert.rejects(()=>store.create(input(),limit,randomUUID()),/unavailable/);
}));
test('all three transfer methods remain unpaid until merchant verification',()=>fixture(async store=>{
  for(const method of ['bank','easypaisa','jazzcash']){
    const value=input();value.paymentMethod=method;const {order}=await store.create(value,catalog,randomUUID());
    assert.equal(order.paymentStatus,'awaiting-transfer');assert.notEqual(order.paymentStatus,'verified');
  }
}));
test('receipt tokens protect private order information and survive reopening storage',async()=>{
  const repository=memoryOrders();
  const store=openOrderStore(repository,secret);
  const key=randomUUID(),created=await store.create(input(),catalog,key);
  await assert.rejects(()=>store.get(created.order.id,'wrong'),error=>error.status===403);
  const reopened=openOrderStore(repository,secret);
  assert.equal((await reopened.get(created.order.id,created.receiptToken)).customer.name,'Checkout Test');
  assert.equal((await reopened.create(input(),catalog,key)).receiptToken,created.receiptToken);
  assert.equal((await reopened.list()).length,1);
  const raw=(await repository.list())[0];
  assert.deepEqual(Object.keys(raw).sort(),['_id','_rev','_type','payload']);
  assert.doesNotMatch(raw.payload,/Checkout Test|03001234567/);
});
test('shipping charges, invalid customer input and disabled payment methods are validated',()=>fixture(async store=>{
  const paidShipping={...catalog,settings:{...catalog.settings,shippingCharge:250}};assert.equal((await store.create(input(),paidShipping,randomUUID())).order.total,2650);
  const noShipping={...catalog,settings:{...catalog.settings,shippingCharge:0}};assert.equal((await store.create(input(),noShipping,randomUUID())).order.total,2400);
  const invalid=input();invalid.customer.phone='12345';await assert.rejects(()=>store.create(invalid,catalog,randomUUID()),/mobile/);
  const disabled={...catalog,settings:{...catalog.settings,paymentMethods:[]}};await assert.rejects(()=>store.create(input(),disabled,randomUUID()),/payment method/);
}));
test('checkout requires the customer to review changed prices or delivery charges',()=>fixture(async store=>{
  const stale=input();stale.items[0].expectedUnitPrice=1000;
  await assert.rejects(()=>store.create(stale,catalog,randomUUID()),error=>error.status===409);
  const shipping=input();shipping.expectedShipping=0;
  await assert.rejects(()=>store.create(shipping,catalog,randomUUID()),error=>error.status===409);
  const current=input();current.items[0].expectedUnitPrice=1200;current.expectedShipping=null;
  assert.equal((await store.create(current,catalog,randomUUID())).order.subtotal,2400);
}));
