import test from 'node:test';
import assert from 'node:assert/strict';
import {cartItems, cartTotal} from '../src/lib/cart.js';
import {checkoutMessage} from '../src/lib/checkout.js';
import {canBuy, whatsappURL, photo} from '../src/lib/ui.js';

test('checkout includes each line and distinguishes unknown, free and priced delivery', () => {
  const products = [{id:'a', name:'Royale', colour:'Red', sku:'MA-A', price:1399},
    {id:'b', name:'Twill', colour:'Tan', sku:'MA-B', price:1199}];
  const cart = {a:2, b:1};
  const subtotal = cartTotal(cart, products);
  assert.equal(subtotal,3997);
  const message = shipping => checkoutMessage(cartItems(cart,products),subtotal,shipping,
    {customer:'A & B', phone:'03001234567', city:'Lahore', address:'House #4', payment:'Cash on delivery'});
  assert.match(message(null), /2 × Royale · Red \(MA-A\) — Rs. 2,798/);
  assert.match(message(null), /Delivery charge: please confirm/);
  assert.doesNotMatch(message(null), /undefined|Total:/);
  assert.match(message(0), /Total: Rs. 3,997/);
  assert.match(message(200), /Total: Rs. 4,197/);
  const url = new URL(whatsappURL('+92 346 1263386',message(null)));
  assert.equal(url.pathname,'/923461263386');
  assert.equal(url.searchParams.get('text'),message(null));
  assert.equal(whatsappURL('', 'x'),null);
  assert.equal(whatsappURL('123', 'x'),null);
});

test('cart only accepts in-stock caps with known prices', () => {
  assert.ok(canBuy({price:1200}));
  for(const override of [{price:null},{price:0},{stockStatus:'sold-out'},{stockQuantity:0}])
    assert.ok(!canBuy({price:1200,...override}));
});

test('cart thumbnails can load a small CDN image', () => {
  const markup = photo({image:'https://cdn.sanity.io/images/sample.jpg'},{sizes:'80px'});
  assert.match(markup,/w=120&amp;auto=format/);
  assert.match(markup,/sizes="80px"/);
});
