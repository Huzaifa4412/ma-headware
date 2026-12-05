import {DatabaseSync} from 'node:sqlite';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {prepareCheckout,OrderError,hash} from './order-rules.mjs';
export {OrderError} from './order-rules.mjs';
export function openOrderStore(directory){
  fs.mkdirSync(directory,{recursive:true});
  const db=new DatabaseSync(path.join(directory,'orders.sqlite'));
  db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, idem TEXT UNIQUE NOT NULL, digest TEXT NOT NULL, token_hash TEXT NOT NULL, token_cipher TEXT, body TEXT NOT NULL, created TEXT NOT NULL);');
  // Receipt tokens are regenerated deterministically from a private local secret, never stored in order bodies.
  const keyFile=path.join(directory,'.receipt-secret');
  if(!fs.existsSync(keyFile))fs.writeFileSync(keyFile,randomBytes(32).toString('hex'),{mode:0o600});
  const secret=fs.readFileSync(keyFile,'utf8');
  const receiptToken=id=>hash(secret+':'+id);
  function create(input,catalog,idem){
    const {digest,buildOrder}=prepareCheckout(input,catalog,idem);
    const existing=db.prepare('SELECT * FROM orders WHERE idem=?').get(idem);
    if(existing){
      if(existing.digest!==digest)throw new OrderError('This checkout request was already used. Review your order and start a new checkout.',409);
      return {order:JSON.parse(existing.body),receiptToken:receiptToken(existing.id),replayed:true};
    }
    const id='MA-'+Date.now().toString(36).toUpperCase()+'-'+randomBytes(3).toString('hex').toUpperCase();
    const order=buildOrder(id);
    db.prepare('INSERT INTO orders(id,idem,digest,token_hash,body,created) VALUES(?,?,?,?,?,?)').run(id,idem,digest,hash(receiptToken(id)),JSON.stringify(order),order.createdAt);
    return {order,receiptToken:receiptToken(id),replayed:false};
  }
  function get(id,token){
    const row=db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if(!row)throw new OrderError('Order not found.',404);
    const given=hash(token||'');
    if(!timingSafeEqual(Buffer.from(row.token_hash),Buffer.from(given)))throw new OrderError('This order link needs its private receipt key.',403);
    return JSON.parse(row.body);
  }
  function patch(id,changes){
    const row=db.prepare('SELECT * FROM orders WHERE id=?').get(id);
    if(!row)throw new OrderError('Order not found.',404);
    const current=JSON.parse(row.body);
    const order={...current,...(typeof changes==='function'?changes(current):changes)};
    db.prepare('UPDATE orders SET body=? WHERE id=?').run(JSON.stringify(order),id);
    return order;
  }
  return {db,create,get,patch,list:()=>db.prepare('SELECT body FROM orders ORDER BY created DESC LIMIT 200').all().map(row=>JSON.parse(row.body)),close:()=>db.close()};
}
