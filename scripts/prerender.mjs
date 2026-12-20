import {mkdir, readFile, writeFile} from 'node:fs/promises';
import project from '../sanity-project.json' with {type:'json'};
import {SITE_ORIGIN as origin, INFO_PAGE_SEO, resolveSeo, shareImageURL} from '../src/lib/seo.js';
import {schemaFor} from '../src/lib/discovery.js';
import {escapeHTML as e} from '../src/lib/ui.js';

process.env.SANITY_PROJECT_ID ||= project.projectId;
const {getCatalog} = await import('../server/catalog.mjs');
const {renderPage} = await import('../src/main.js');
const catalog = await getCatalog({fresh:true});
if (catalog.source !== 'sanity' && process.env.VERCEL) throw Error('Cannot publish a fallback catalogue');
const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html',dist),'utf8');
const headBlock = /<!-- seo:start[^]*?<!-- seo:end -->/;
const bodyBlock = /<main id="main"[^]*?<\/main>/;
if (!headBlock.test(template) || !bodyBlock.test(template)) throw Error('Missing storefront template markers');
const paths = ['/', '/shop', ...Object.keys(INFO_PAGE_SEO),
  ...catalog.collections.map(c=>'/collections/'+c.key),
  ...catalog.products.map(p=>'/products/'+p.slug)];
const sitemap = [];
const safePath = /^\/(?:[a-z0-9_-]+(?:\/[a-z0-9_-]+)?)?$/i;
if (new Set(paths).size !== paths.length) throw Error('Duplicate catalogue route');

async function write(file, content) {
  const target = new URL(file,dist);
  await mkdir(new URL('.',target), {recursive:true});
  await writeFile(target, content);
}

// New CMS routes resolve through the shell until the next catalogue build.
await write('app-shell.html',template);
for (const path of [...paths,'/404']) {
  if (!safePath.test(path)) throw Error('Invalid route '+path);
  const page = await renderPage(path,catalog);
  const meta = resolveSeo(page.routeSeo,catalog.settings.defaultSeo);
  const url = origin+path;
  const skip = page.forceNoIndex || meta.noIndex;
  const schema = schemaFor(path,catalog,meta,page.product,page.routeCollection);
  const head = [
    '<title>'+e(meta.title)+'</title>',
    '<meta name="description" content="'+e(meta.description)+'">',
    '<meta property="og:site_name" content="MA Headware">',
    '<meta property="og:type" content="'+(page.product?'product':'website')+'">',
    '<meta property="og:title" content="'+e(meta.title)+'">',
    '<meta property="og:description" content="'+e(meta.description)+'">',
    '<meta property="og:image" content="'+e(shareImageURL(meta.image,origin))+'">',
    '<meta property="og:image:alt" content="'+e(meta.imageAlt)+'">',
    '<meta name="twitter:card" content="summary_large_image">',
    ...(skip ? ['<meta name="robots" content="noindex, follow">'] : [
      '<meta property="og:url" content="'+e(url)+'">',
      '<link rel="canonical" href="'+e(url)+'">',
      '<script id="page-schema" type="application/ld+json">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>'
    ]),
  ].join('\n  ');
  const html = template.replace(headBlock,()=>head)
    .replace(bodyBlock,()=>'<main id="main" tabindex="-1">'+page.html+'</main>');
  await write(path==='/'?'index.html':path.slice(1)+'.html',html);
  if (!skip) sitemap.push('  <url><loc>'+e(url)+'</loc></url>');
}
await write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+sitemap.join('\n')+'\n</urlset>\n');
await write('robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml\n');
console.log('Prerendered '+sitemap.length+' indexable pages for '+origin+' ('+catalog.source+')');
