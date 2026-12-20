import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SITE_ORIGIN as origin} from '../src/lib/seo.js';

const live = process.argv.includes('--live');
async function read(path) {
  if (!live) {
    const file = path === '/' ? '/index.html' : path.includes('.') ? path : path + '.html';
    return readFile(new URL('../dist'+file,import.meta.url),'utf8');
  }
  const res = await fetch(origin+path,{redirect:'manual'});
  assert.equal(res.status,200,path);
  assert.doesNotMatch(res.headers.get('x-robots-tag') || '',/noindex/i);
  return res.text();
}

const xml = await read('/sitemap.xml');
assert.ok((await read('/robots.txt')).includes('Sitemap: '+origin+'/sitemap.xml'));
const urls = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]);
assert.equal(urls.length,new Set(urls).size);
for (const path of ['/','/shop','/cap-size-guide','/delivery']) assert.ok(urls.includes(origin+path));
const titles = new Set(), descriptions = new Set(), linked = new Set();
await Promise.all(urls.map(async url=>{
  assert.equal(new URL(url).origin,origin);
  const path = new URL(url).pathname;
  const html = await read(path);
  assert.ok(html.includes('<link rel="canonical" href="'+url+'">'),path);
  assert.doesNotMatch(html,/name="robots" content="noindex|Preparing the lookbook/);
  assert.equal(html.match(/<h1[ >]/g)?.length,1,path);
  const title = html.match(/<title>(.+?)<\/title>/)?.[1];
  const description = html.match(/name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && !titles.has(title),title);
  assert.ok(description && !descriptions.has(description),description);
  titles.add(title);
  descriptions.add(description);
  const graph = JSON.parse(html.match(/<script id="page-schema" type="application\/ld\+json">(.+?)<\/script>/)?.[1])['@graph'];
  assert.ok(graph.some(x=>x['@id']===url+'#page'),path);
  const product = graph.find(x=>x['@type']==='Product');
  if (product) {
    assert.equal(product.offers.url,url);
    assert.equal(product.offers.priceCurrency,'PKR');
    assert.ok(html.includes('Rs. '+product.offers.price.toLocaleString('en-PK')));
    assert.equal(product.offers.availability.endsWith('OutOfStock'),html.includes('stock-badge is-sold-out'));
  }
  for (const link of html.matchAll(/<a [^>]*href="(\/[^"#]*)/g)) linked.add(origin+link[1]);
}));
for(const url of urls) assert.ok(linked.has(url),'Orphan: '+url);
console.log('Verified robots, sitemap, metadata, HTML, JSON-LD, offers and inbound links for '+urls.length+' pages ('+(live?'live':'build')+').');
