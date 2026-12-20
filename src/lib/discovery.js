import {escapeHTML as e, money} from './ui.js';
import {SITE_NAME, SITE_ORIGIN, shareImageURL} from './seo.js';

export function guide(catalog) {
  const caps = catalog.products.filter(p => p.collection === 'velvet');
  return `<article class="section info-page fit-guide">
    <a class="back-link" data-link href="/shop">← All caps</a>
    <div class="page-heading"><h1>How to measure your cap size</h1>
    <p>Measure around your head where the band of the cap will sit. Use centimetres so you can compare the result directly with the size range on the product page.</p></div>
    <section><h2>Where should the tape sit?</h2>
    <ol><li>Place a flexible tape across your forehead, just above your eyebrows.</li>
    <li>Keep it level above your ears and around the widest part of the back of your head.</li>
    <li>Hold it snugly without pressing into your skin. Measure twice. If you use string, lay it flat against a ruler afterwards.</li></ol></section>
    <section><h2>Which MA velvet caps fit my measurement?</h2>
    <p>Check each model’s range below. For example, a 58 cm measurement falls within a 54–61 cm range. The strap changes the circumference, but the structured front keeps its shape.</p>
    ${caps.map(p=>`<p><a data-link href="/products/${e(p.slug)}">${e(p.name)}</a> · ${e(p.colour)} · ${e(p.sizeAndFit?.sizeRange || 'Ask us for measurements')}</p>`).join('')}
    <p>If you’re near the limit, ask MA Headware about crown depth and strap length before ordering. For other styles, check the individual listing.</p></section>
    <section><h2>Velvet or cotton twill?</h2>
    <p>Choose <a data-link href="/collections/velvet">velvet</a> for a plush surface that changes shade as the light moves. Choose <a data-link href="/collections/signature">Signature cotton twill</a> for a woven finish with a cream crown and contrasting brim.</p></section>
    <a class="button primary" data-link href="/shop">Compare caps</a></article>`;
}

export function answers(path, catalog) {
  const {products,settings} = catalog;
  const velvet = products.filter(p=>p.collection === 'velvet');
  const questions = [];
  if (path === '/' || path === '/shop') {
    questions.push(['Which caps does MA Headware sell in Pakistan?',
      'MA Headware offers two-tone baseball caps with embroidered MA lettering. Compare <a data-link href="/collections/velvet">plush velvet caps</a>, <a data-link href="/collections/signature">Signature cotton twill caps</a> and <a data-link href="/collections/suede">suede caps</a>.']);
    questions.push(['How do I order a cap for delivery in Pakistan?',
      'Add an available cap to your cart, enter your delivery details and review the order. Send the prepared message on WhatsApp so MA Headware can confirm stock and the final total. <a data-link href="/delivery">Check delivery and payment details</a>.']);
  }
  if (path === '/collections/velvet' && velvet.length) {
    questions.push(['How much do MA velvet caps cost in Pakistan?',velvet.map(p=>
      `<a data-link href="/products/${e(p.slug)}">${e(p.name)}</a> (${e(p.colour)}) — ${e(money(p.price))}${p.stockStatus==='sold-out'||p.stockQuantity===0?' (sold out)':''}`).join('<br>') +
      '<br>Delivery: ' + (settings.shippingCharge == null ? 'confirmed on WhatsApp before dispatch.' : money(settings.shippingCharge))]);
    questions.push(['How do the two velvet colourways differ?', 'Royale Burgundy pairs a black front with burgundy panels and gold embroidery. Mocha Luxe pairs sand and mocha with black embroidery. Both have a curved visor and adjustable rear strap.']);
  }
  if (!questions.length) return '';
  return `<section class="section cap-answers"><h2>Choosing your cap</h2>${questions.map(([q,a])=>`<div><h3>${q}</h3><p>${a}</p></div>`).join('')}
    <a data-link class="text-link" href="/cap-size-guide">How to measure your cap size →</a></section>`;
}

export function schemaFor(path, catalog, meta, product, collection) {
  const origin = SITE_ORIGIN;
  const url = origin + path;
  const shop = {'@id':origin+'/#store'};
  const website = {'@id':origin+'/#website'};
  const graph = [
    {...shop,'@type':'OnlineStore',name:SITE_NAME,url:origin+'/',sameAs:[catalog.settings.instagram],
      telephone:catalog.settings.whatsappNumber,areaServed:'Pakistan'},
    {...website,'@type':'WebSite',name:SITE_NAME,url:origin+'/',publisher:shop},
  ];
  const listing = path==='/shop' || !!collection;
  const page = {'@type':listing?'CollectionPage':'WebPage','@id':url+'#page',url,name:meta.title,
    description:meta.description,isPartOf:website,inLanguage:'en-PK'};
  graph.push(page);
  const crumbs = [['Home','/']];
  if (product || collection || listing) crumbs.push(['Shop','/shop']);
  if (product) {
    const c = catalog.collections.find(c=>c.key===product.collection);
    if (c) crumbs.push([c.title,'/collections/'+c.key]);
    const p = product;
    const name = [p.name,p.colour].filter(Boolean).join(' — ');
    crumbs.push([name,path]);
    if (Number.isInteger(p.price) && p.price>0) {
      page.mainEntity = {'@id':url+'#product'};
      graph.push({...page.mainEntity,'@type':'Product',name,url,sku:p.sku||undefined,color:p.colour,
        description:p.description||meta.description,brand:{'@type':'Brand',name:SITE_NAME},
        image:p.image?[shareImageURL(p.image,origin)]:undefined,
        offers:{'@type':'Offer',url,priceCurrency:'PKR',price:p.price,seller:shop,
          availability:'https://schema.org/'+(p.stockStatus==='sold-out'||p.stockQuantity===0?'OutOfStock':'InStock')}});
    }
  } else if (collection) crumbs.push([collection.title,path]);
  else if (path!=='/' && !listing) crumbs.push([meta.title.split(' — ')[0],path]);
  if (listing) {
    const items = catalog.products.filter(p=>!p.seo?.noIndex && (!collection || p.collection===collection.key));
    page.mainEntity = {'@type':'ItemList',itemListElement:items.map((p,i)=>({
      '@type':'ListItem',position:i+1,name:[p.name,p.colour].filter(Boolean).join(' — '),url:origin+'/products/'+p.slug
    }))};
  }
  if (crumbs.length>1) page.breadcrumb = {'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,href],i)=>({
    '@type':'ListItem',position:i+1,name,item:origin+href
  }))};
  return {'@context':'https://schema.org','@graph':graph};
}
