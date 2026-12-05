import {createHash} from 'node:crypto';
export class OrderError extends Error {constructor(message,status=400){super(message);this.status=status}}
export const hash=value=>createHash('sha256').update(value).digest('hex');

export function prepareCheckout(input,catalog,idem){
    if(!/^[0-9a-f-]{36}$/i.test(idem||''))throw new OrderError('A valid checkout request ID is required.');
    if(!input||typeof input!=='object'||!Array.isArray(input.items)||!input.items.length||input.items.length>20)throw new OrderError('Add at least one cap to your cart.');
    const clean=(v,max=150)=>typeof v==='string'?v.trim().slice(0,max):'';
    const c=input.customer||{};
    const customer={name:clean(c.name,100),phone:clean(c.phone,30).replace(/[\s()-]/g,''),email:clean(c.email,150),address:clean(c.address,300),city:clean(c.city,100),province:clean(c.province,60),postalCode:clean(c.postalCode,12)};
    if(customer.name.length<2)throw new OrderError('Enter your full name.');
    if(!/^(?:\+92|0092|92|0)3\d{9}$/.test(customer.phone))throw new OrderError('Enter a valid Pakistani mobile number.');
    if(customer.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email))throw new OrderError('Enter a valid email address.');
    if(customer.address.length<10||customer.city.length<2||customer.province.length<2)throw new OrderError('Complete your street address, city and province.');
    const method=catalog.settings.paymentMethods.find(m=>m.key===input.paymentMethod&&m.enabled);
    if(!method)throw new OrderError('Choose an available payment method.');
    const merged=new Map();
    for(const row of input.items){
      if(!row||typeof row.id!=='string'||!Number.isInteger(row.quantity)||row.quantity<1||row.quantity>10)throw new OrderError('Check the quantities in your cart.');
      merged.set(row.id,(merged.get(row.id)||0)+row.quantity);
    }
    const normalized={customer,paymentMethod:method.key,items:[...merged].sort(([a],[b])=>a.localeCompare(b)),note:clean(input.note,500)};
    const digest=hash(JSON.stringify(normalized));
  return {digest,buildOrder(id){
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
    return order;
  }};
}
