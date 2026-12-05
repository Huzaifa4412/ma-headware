import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {openOrderStore} from '../server/orders.mjs';
import {products,collections,storeSettings} from '../src/data/catalog.js';
const catalog={products,collections,settings:storeSettings};
const input=()=>({customer:{name:'Checkout Test',phone:'03001234567',address:'Test address 123, test street',city:'Karachi',province:'Sindh',email:'test@example.invalid'},items:[{id:'navy',quantity:2}],paymentMethod:'cod'});
function fixture(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ma-orders-test-'));const store=openOrderStore(dir);try{fn(store,dir);}finally{store.close();fs.rmSync(dir,{recursive:true,force:true});}}
test('server computes prices, ignores submitted totals, and keeps unknown shipping pending',()=>fixture(store=>{
  const value=input();value.total=1;value.items[0].price=1;
  const {order}=store.create(value,catalog,randomUUID());
  assert.equal(order.subtotal,2400);assert.equal(order.total,null);assert.equal(order.shipping,null);assert.equal(order.paymentStatus,'due-on-delivery');
}));
test('replayed checkout returns the saved order; changing the same request ID is rejected',()=>fixture(store=>{
  const key=randomUUID(),value=input(),first=store.create(value,catalog,key),again=store.create(value,catalog,key);
  assert.equal(again.order.id,first.order.id);assert.equal(again.receiptToken,first.receiptToken);assert.equal(again.replayed,true);assert.equal(store.list().length,1);
  value.items[0].quantity=1;assert.throws(()=>store.create(value,catalog,key),error=>error.status===409);
}));
test('unknown prices, sold out caps and invalid combined quantities cannot be ordered',()=>fixture(store=>{
  const a=input();a.items=[{id:'velvet-camel',quantity:1}];assert.throws(()=>store.create(a,catalog,randomUUID()),/not confirmed/);
  const b=input();b.items=[{id:'navy',quantity:6},{id:'navy',quantity:6}];assert.throws(()=>store.create(b,catalog,randomUUID()),/unavailable/);
  const sold={...catalog,products:products.map(p=>({...p,stockStatus:'sold-out'}))};assert.throws(()=>store.create(input(),sold,randomUUID()),/no longer available/);
  const limit={...catalog,products:products.map(p=>({...p,stockQuantity:1}))};assert.throws(()=>store.create(input(),limit,randomUUID()),/unavailable/);
}));
test('all three transfer methods remain unpaid until merchant verification',()=>fixture(store=>{
  for(const method of ['bank','easypaisa','jazzcash']){
    const value=input();value.paymentMethod=method;const {order}=store.create(value,catalog,randomUUID());
    assert.equal(order.paymentStatus,'awaiting-transfer');assert.notEqual(order.paymentStatus,'verified');
  }
}));
test('receipt tokens protect private order information and orders survive reopening storage',()=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ma-orders-test-'));let store=openOrderStore(dir);
  try{
    const key=randomUUID(),created=store.create(input(),catalog,key);
    assert.throws(()=>store.get(created.order.id,'wrong'),error=>error.status===403);
    assert.equal(store.get(created.order.id,created.receiptToken).customer.name,'Checkout Test');
    store.close();store=openOrderStore(dir);
    assert.equal(store.create(input(),catalog,key).receiptToken,created.receiptToken);assert.equal(store.list().length,1);
  }finally{store.close();fs.rmSync(dir,{recursive:true,force:true});}
});
test('shipping charges, invalid customer input and disabled payment methods are validated',()=>fixture(store=>{
  const paidShipping={...catalog,settings:{...catalog.settings,shippingCharge:250}};assert.equal(store.create(input(),paidShipping,randomUUID()).order.total,2650);
  const noShipping={...catalog,settings:{...catalog.settings,shippingCharge:0}};assert.equal(store.create(input(),noShipping,randomUUID()).order.total,2400);
  const invalid=input();invalid.customer.phone='12345';assert.throws(()=>store.create(invalid,catalog,randomUUID()),/mobile/);
  const disabled={...catalog,settings:{...catalog.settings,paymentMethods:[]}};assert.throws(()=>store.create(input(),disabled,randomUUID()),/payment method/);
}));
test('checkout requires the customer to review changed prices or delivery charges',()=>fixture(store=>{
  const stale=input();stale.items[0].expectedUnitPrice=1000;
  assert.throws(()=>store.create(stale,catalog,randomUUID()),error=>error.status===409);
  const shipping=input();shipping.expectedShipping=0;
  assert.throws(()=>store.create(shipping,catalog,randomUUID()),error=>error.status===409);
  const current=input();current.items[0].expectedUnitPrice=1200;current.expectedShipping=null;
  assert.equal(store.create(current,catalog,randomUUID()).order.subtotal,2400);
}));
