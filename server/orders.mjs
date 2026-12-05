import {createCipheriv,createDecipheriv,createHmac,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
export class OrderError extends Error {constructor(message,status=400){super(message);this.status=status}}
const hash=value=>createHash('sha256').update(value).digest('hex');
export function openOrderStore(repository,secret){
  if (!/^[0-9a-f]{64}$/i.test(secret)) throw new Error('Set a 32-byte hex ORDER_ENCRYPTION_KEY.');
  const derive=purpose=>createHmac('sha256',Buffer.from(secret,'hex')).update(purpose).digest();
  const encryptionKey=derive('order encryption');
  const mac=(purpose,value)=>createHmac('sha256',derive(purpose)).update(value).digest('hex');
  const receiptToken=id=>mac('receipt token',id);
  function encrypt(value,context){
    const iv=randomBytes(12);
    const cipher=createCipheriv('aes-256-gcm',encryptionKey,iv);
    cipher.setAAD(Buffer.from(context));
    const encrypted=Buffer.concat([cipher.update(value),cipher.final()]);
    return Buffer.concat([iv,cipher.getAuthTag(),encrypted]);
  }
  function decrypt(value,context){
    const decipher=createDecipheriv('aes-256-gcm',encryptionKey,value.subarray(0,12));
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(value.subarray(12,28));
    return Buffer.concat([decipher.update(value.subarray(28)),decipher.final()]);
  }
  const pack=(id,value)=>encrypt(Buffer.from(JSON.stringify(value)),id).toString('base64');
  const unpack=doc=>JSON.parse(decrypt(Buffer.from(doc.payload,'base64'),doc._id));
  function replay(doc,digest){
    const {order,digest:storedDigest}=unpack(doc);
    if(storedDigest!==digest)throw new OrderError('This checkout request was already used. Review your order and start a new checkout.',409);
    return {order,receiptToken:receiptToken(order.id),replayed:true};
  }
  async function create(input,catalog,idem,{requiresLiveCatalog=false}={}){
    if(typeof idem!=='string'||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(idem))throw new OrderError('A valid checkout request ID is required.');
    if(!input||typeof input!=='object'||!Array.isArray(input.items)||!input.items.length||input.items.length>20)throw new OrderError('Add at least one cap to your cart.');
    const clean=(v,max=150)=>typeof v==='string'?v.trim().slice(0,max):'';
    const c=input.customer||{};
    const customer={name:clean(c.name,100),phone:clean(c.phone,30).replace(/[\s()-]/g,''),email:clean(c.email,150),address:clean(c.address,300),city:clean(c.city,100),province:clean(c.province,60),postalCode:clean(c.postalCode,12)};
    if(customer.name.length<2)throw new OrderError('Enter your full name.');
    if(!/^(?:\+92|0092|92|0)3\d{9}$/.test(customer.phone))throw new OrderError('Enter a valid Pakistani mobile number.');
    if(customer.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))throw new OrderError('Enter a valid email address.');
    if(customer.address.length<10||customer.city.length<2||customer.province.length<2)throw new OrderError('Complete your street address, city and province.');
    if(typeof input.paymentMethod!=='string')throw new OrderError('Choose an available payment method.');
    const merged=new Map();
    for(const row of input.items){
      if(!row||typeof row.id!=='string'||!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>10)throw new OrderError('Check the quantities in your cart.');
      merged.set(row.id,(merged.get(row.id)||0)+row.quantity);
    }
    const normalized={customer,paymentMethod:input.paymentMethod,items:[...merged].sort(([a],[b])=>a.localeCompare(b)),note:clean(input.note,500)};
    const digest=hash(JSON.stringify(normalized));
    const id='MA-'+mac('order id',idem.toLowerCase()).slice(0,32).toUpperCase();
    const existing=await repository.get(id);
    if(existing)return replay(existing,digest);
    if(requiresLiveCatalog&&catalog.source!=='sanity')throw new OrderError('Checkout is temporarily unavailable. Your bag is saved. Please try again later.',503);
    const method=catalog.settings.paymentMethods.find(m=>m.key===input.paymentMethod&&m.enabled);
    if(!method)throw new OrderError('Choose an available payment method.');
    const items=[...merged].map(([id,quantity])=>{
      const p=catalog.products.find(p=>p.id===id);
      if(!p||p.stockStatus==='sold-out')throw new OrderError('A cap in your cart is no longer available. Refresh your cart.',409);
      if(!Number.isInteger(p.price)||p.price<=0)throw new OrderError('The price for '+p.name+' is not confirmed yet.',409);
      if(input.items.some(row=>row.id===id&&row.expectedUnitPrice!==undefined&&row.expectedUnitPrice!==p.price))throw new OrderError('A price in your bag has changed. Review the updated total before placing your order.',409);
      if(quantity>10||(Number.isInteger(p.stockQuantity)&&quantity>p.stockQuantity))throw new OrderError('The requested quantity is unavailable for '+p.colour+'.',409);
      return {id:p.id,sku:p.sku,name:p.name,colour:p.colour,slug:p.slug,unitPrice:p.price,quantity,lineTotal:p.price*quantity,image:p.image,crop:p.crop||null};
    });
    const subtotal=items.reduce((sum,p)=>sum+p.lineTotal,0);
    const shipping=Number.isInteger(catalog.settings.shippingCharge)&&catalog.settings.shippingCharge>=0?catalog.settings.shippingCharge:null;
    if(Object.hasOwn(input,'expectedShipping')&&input.expectedShipping!==shipping)throw new OrderError('The delivery charge has changed. Review the updated total before placing your order.',409);
    const order={id,createdAt:new Date().toISOString(),customer,items,paymentMethod:method.key,paymentTitle:method.title,paymentStatus:method.key==='cod'?'due-on-delivery':'awaiting-transfer',status:'awaiting-confirmation',subtotal,shipping,total:shipping===null?null:subtotal+shipping,currency:'PKR',note:normalized.note,transactionReference:'',hasProof:false};
    const payload=pack(id,{order,digest});
    const saved=await repository.create({_id:id,_type:'checkoutOrder',payload});
    if(saved.payload!==payload)return replay(saved,digest);
    return {order,receiptToken:receiptToken(id),replayed:false};
  }
  async function read(id){
    const doc=await repository.get(id);
    if(!doc)throw new OrderError('Order not found.',404);
    return doc;
  }
  async function get(id,token){
    const doc=await read(id);
    const given=hash(token||'');
    if(!timingSafeEqual(Buffer.from(hash(receiptToken(id))),Buffer.from(given)))throw new OrderError('This order link needs its private receipt key.',403);
    return unpack(doc).order;
  }
  async function patch(id,changes){
    for(let attempt=0;attempt<3;attempt++){
      const doc=await read(id);
      const record=unpack(doc);
      const update=changes(record);
      const next={...record,...update,order:{...record.order,...update.order}};
      try{
        await repository.update(doc,pack(id,next));
        return next.order;
      }catch(error){
        if(error.statusCode!==409)throw error;
      }
    }
    throw new OrderError('The order changed. Please try again.',409);
  }
  const list=async()=>(await repository.list()).map(doc=>unpack(doc).order);
  async function saveProof(id,bytes){return repository.upload(encrypt(bytes,id+':proof'));}
  async function getProof(id){
    const {order,proof}=unpack(await read(id));
    if(!proof)throw new OrderError('Receipt not found.',404);
    return {type:order.proofType,bytes:decrypt(await repository.download(proof),id+':proof')};
  }
  return {create,get,patch,list,saveProof,getProof};
}
