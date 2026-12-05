const key='ma-headware-bag';
export function loadCart(){
  try{const saved=JSON.parse(localStorage.getItem(key)||'{}');return Object.fromEntries(Object.entries(saved||{}).filter(([id,q])=>typeof id==='string'&&Number.isInteger(q)&&q>0&&q<=10));}catch{return {};}
}
export function saveCart(cart){try{localStorage.setItem(key,JSON.stringify(cart));}catch{}}
export function cartItems(cart,products){return Object.entries(cart).map(([id,quantity])=>({product:products.find(p=>p.id===id),id,quantity}));}
export function cartTotal(cart,products){return cartItems(cart,products).reduce((sum,item)=>sum+(item.product?.price||0)*item.quantity,0);}
