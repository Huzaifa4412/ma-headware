import {randomUUID} from 'node:crypto';

export function memoryOrders(){
  const documents=new Map();
  const proofs=new Map();
  return {
    get:async id=>documents.get(id),
    async create(document){
      if(!documents.has(document._id))documents.set(document._id,{...document,_rev:randomUUID()});
      return documents.get(document._id);
    },
    async update(doc,payload){
      if(doc._rev!==documents.get(doc._id)?._rev)throw Object.assign(new Error('Revision conflict'),{statusCode:409});
      documents.set(doc._id,{...doc,_rev:randomUUID(),payload});
    },
    list:async()=>[...documents.values()].reverse(),
    async upload(bytes){
      const id=randomUUID();
      proofs.set(id,bytes);
      return id;
    },
    download:async id=>proofs.get(id),
  };
}
