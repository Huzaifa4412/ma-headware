import {createClient} from '@sanity/client';

export function sanityOrders({projectId,dataset,catalogDataset,token,apiVersion}){
  if(!projectId||!dataset||dataset===catalogDataset||!token){
    throw new Error('Configure checkout with a separate Sanity orders dataset and server token.');
  }
  const client=createClient({projectId,dataset,token,apiVersion,useCdn:false,perspective:'published'});
  return {
    get:id=>client.getDocument(id),
    create:document=>client.createIfNotExists(document,{visibility:'sync'}),
    update:(doc,payload)=>client.patch(doc._id).ifRevisionId(doc._rev).set({payload}).commit(),
    list:()=>client.fetch('*[_type == "checkoutOrder"] | order(_createdAt desc)[0...200]{_id,payload}'),
    async upload(bytes){
      const asset=await client.assets.upload('file',bytes,{
        filename:'encrypted-receipt.bin',
        contentType:'application/octet-stream',
      });
      return asset.url;
    },
    async download(url){
      const receiptUrl=new URL(url);
      if(receiptUrl.origin!=='https://cdn.sanity.io'||!receiptUrl.pathname.startsWith('/files/'+projectId+'/'+dataset+'/')){
        throw new Error('Unexpected receipt storage URL.');
      }
      const response=await fetch(receiptUrl,{redirect:'error'});
      if(!response.ok)throw new Error('Encrypted receipt is unavailable.');
      return Buffer.from(await response.arrayBuffer());
    },
  };
}
