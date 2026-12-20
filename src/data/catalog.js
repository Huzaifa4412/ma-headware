export const collections = [
  {
    key: 'velvet',
    title: 'The Velvet Collection',
    slug: 'velvet',
    subtitle: 'Plush velvet. Elevated presence.',
    description: 'Our premium velvet edition. Rich pile texture, deep contrasting crowns and raised MA embroidery.',
    image: '/images/velvet-maroon-original.jpg',
    imageAlt: 'The Velvet Collection — MA Royale Burgundy with gold MA monogram',
    featured: true,
    sortOrder: 1,
    seo: {
      metaTitle: 'The Velvet Collection — MA Headware',
      metaDescription: 'Premium velvet caps by MA Headware: MA Royale Burgundy and MA Mocha Luxe with raised MA embroidery.',
      ogImage: '/images/velvet-maroon-original.jpg',
      ogImageAlt: 'The Velvet Collection — MA Headware',
      noIndex: false,
    },
  },
  {
    key: 'signature',
    title: 'The Signature Collection',
    slug: 'signature',
    subtitle: 'Where the statement started.',
    description: 'White crowns. Contrasting brims. MA Midnight, MA Monochrome, MA Sandstone and MA Forest Edge.',
    image: '/images/new-collection-4.jpg',
    imageAlt: 'Original MA caps in navy blue, brown, black and green',
    featured: true,
    sortOrder: 2,
    seo: {
      metaTitle: 'The Signature Collection — MA Headware',
      metaDescription: 'White crowns. Contrasting brims. The MA monogram, in four everyday colours.',
      ogImage: '/images/new-collection-4.jpg',
      ogImageAlt: 'Original MA caps in navy blue, brown, black and green',
      noIndex: false,
    },
  },
];

const defaultCareInstructions = [
  'Spot clean gently with a soft cloth and cool water.',
  'Do not machine wash, bleach, wring or tumble dry.',
  'Air dry in shade away from direct heat to keep the crown shape.',
];

const defaultShippingAndReturns = {
  dispatchWindow: 'Dispatched after order confirmation',
  deliveryEstimate: 'Delivered across Pakistan',
  shippingNote: 'Delivery charges are confirmed by MA Headware before dispatch or manual transfer.',
  returnsPolicy: 'Contact @ma_headware on Instagram prior to dispatch for sizing or exchange arrangements.',
};

const defaultVelvetCareInstructions = [
  'Brush gently along the velvet nap with a soft-bristle garment brush.',
  'Spot clean lightly with a clean damp cloth; avoid soaking or rubbing.',
  'Do not machine wash, bleach, wring or tumble dry; air dry away from direct heat.',
];

const rawProducts = [
  {
    id: 'velvet-maroon',
    sku: 'MA-VELVET-MAROON',
    slug: 'ma-royale-burgundy',
    name: 'MA Royale Burgundy',
    subtitle: 'Obsidian black velvet crown, deep burgundy panels & raised gold MA monogram.',
    collection: 'velvet',
    collectionTitle: 'The Velvet Collection',
    colour: 'Black × Burgundy',
    hex: '#5a1622',
    price: null,
    compareAtPrice: null,
    isNew: true,
    badge: 'Premium Velvet',
    stockStatus: 'available',
    discount: {
      enabled: false,
      label: null,
      percentage: null,
      amountOff: null,
      savingsAmount: null,
      promoCode: null,
      endsAt: null,
    },
    image: '/images/velvet-maroon-original.jpg',
    crop: null,
    gallery: ['/images/velvet-maroon-original.jpg', '/images/velvet-maroon-lifestyle.jpg'],
    images: [
      {
        url: '/images/velvet-maroon-original.jpg',
        alt: 'MA Royale Burgundy — Black × Burgundy velvet cap with metallic gold MA monogram',
        caption: 'Jet-black velvet front crown with raised gold MA monogram',
        isPrimary: true,
      },
      {
        url: '/images/velvet-maroon-lifestyle.jpg',
        alt: 'MA Royale Burgundy — editorial portrait in velvet',
        caption: 'Deep burgundy velvet visor and side panels with gold script embroidery',
        isPrimary: false,
      },
    ],
    description:
      'Our premium velvet edition in obsidian black and deep burgundy. Finished with a raised metallic gold MA monogram and signature script embroidery on the side.',
    body: [
      {
        _type: 'block',
        _key: 'velvet-maroon-body-1',
        style: 'normal',
        markDefs: [],
        children: [
          {
            _type: 'span',
            _key: 'velvet-maroon-span-1',
            text: 'Crafted from rich plush velvet, MA Royale Burgundy pairs a jet-black front crown with deep burgundy panels, a curved velvet visor and raised metallic gold MA embroidery.',
            marks: [],
          },
        ],
      },
    ],
    details: [
      'Plush velvet crown & curved brim',
      'Black front crown with deep burgundy panels',
      'Raised metallic gold MA embroidery',
      'Signature script embroidery on the side',
    ],
    specifications: [
      {label: 'Material', value: 'High-pile luxury velvet panels & visor', group: 'materials'},
      {label: 'Colourway', value: 'Black × Burgundy with Gold embroidery', group: 'materials'},
      {label: 'Crown', value: 'Structured two-tone 6-panel silhouette', group: 'construction'},
      {label: 'Monogram', value: 'Raised metallic gold 3D MA embroidery', group: 'construction'},
      {label: 'Closure', value: 'Adjustable rear strap', group: 'sizing'},
      {label: 'Origin', value: 'Designed by MA Headware, Pakistan', group: 'origin'},
    ],
    sizeAndFit: {
      fitSummary: 'One size fits most — structured premium crown.',
      sizeRange: '54–61 cm adjustable circumference',
      crownHeight: 'Mid-profile structured front',
      brimLength: 'Pre-curved visor',
      adjustability: 'Adjustable rear strap closure',
      fitNotes: 'Message @ma_headware on Instagram for sizing guidance or to confirm availability.',
    },
    careInstructions: [...defaultVelvetCareInstructions],
    shippingAndReturns: {...defaultShippingAndReturns},
    relatedProductIds: ['velvet-camel', 'black', 'navy', 'brown'],
    source: 'https://www.instagram.com/ma_headware/',
    seo: {
      metaTitle: 'MA Royale Burgundy — Black × Burgundy Velvet | MA Headware',
      metaDescription:
        'MA Royale Burgundy premium velvet cap in Black × Burgundy with raised gold MA monogram and signature side embroidery.',
      ogImage: '/images/velvet-maroon-original.jpg',
      ogImageAlt: 'MA Royale Burgundy — Black × Burgundy',
      noIndex: false,
    },
  },
  {
    id: 'velvet-camel',
    sku: 'MA-VELVET-CAMEL',
    slug: 'ma-mocha-luxe',
    name: 'MA Mocha Luxe',
    subtitle: 'Champagne sand velvet crown, warm mocha-brown panels & raised black MA monogram.',
    collection: 'velvet',
    collectionTitle: 'The Velvet Collection',
    colour: 'Sand × Mocha',
    hex: '#9c7148',
    price: null,
    compareAtPrice: null,
    isNew: true,
    badge: 'Premium Velvet',
    stockStatus: 'available',
    discount: {
      enabled: false,
      label: null,
      percentage: null,
      amountOff: null,
      savingsAmount: null,
      promoCode: null,
      endsAt: null,
    },
    image: '/images/velvet-sand-studio.jpg',
    crop: null,
    gallery: [
      '/images/velvet-sand-studio.jpg',
      '/images/new-collection-1.jpg',
      '/images/new-collection-2.jpg',
      '/images/velvet-sand-editorial.jpg',
    ],
    images: [
      {
        url: '/images/velvet-sand-studio.jpg',
        alt: 'MA Mocha Luxe — Sand × Mocha velvet studio photograph',
        caption: 'Champagne sand velvet front crown with warm mocha-brown brim',
        isPrimary: true,
      },
      {
        url: '/images/new-collection-1.jpg',
        alt: 'MA Mocha Luxe — editorial campaign portrait',
        caption: 'Warm mocha-brown finish with raised black MA monogram and side statement embroidery',
        isPrimary: false,
      },
      {
        url: '/images/new-collection-2.jpg',
        alt: 'MA Mocha Luxe — skyline still-life campaign shot',
        caption: 'Two-tone sand & mocha silhouette with stitched side statement',
        isPrimary: false,
      },
      {
        url: '/images/velvet-sand-editorial.jpg',
        alt: 'MA Mocha Luxe — golden-hour editorial photograph',
        caption: 'Soft velvety nap and raised black MA embroidery in golden light',
        isPrimary: false,
      },
    ],
    description:
      'Our premium velvet edition in champagne sand and warm mocha brown. A plush, light-catching velvet finish with raised black MA embroidery and the statement stitched into the side.',
    body: [
      {
        _type: 'block',
        _key: 'velvet-camel-body-1',
        style: 'normal',
        markDefs: [],
        children: [
          {
            _type: 'span',
            _key: 'velvet-camel-span-1',
            text: 'Woven with a soft champagne-sand velvet front and warm mocha-brown visor and side panels, MA Mocha Luxe pairs warm neutral tones with bold raised black MA stitching and signature side embroidery.',
            marks: [],
          },
        ],
      },
    ],
    details: [
      'Plush velvet crown & curved brim',
      'Champagne sand front with warm mocha-brown panels',
      'Raised black 3D MA embroidery',
      'Embroidered statement on the side',
    ],
    specifications: [
      {label: 'Material', value: 'High-pile luxury velvet panels & visor', group: 'materials'},
      {label: 'Colourway', value: 'Sand × Mocha with Black embroidery', group: 'materials'},
      {label: 'Crown', value: 'Structured two-tone 6-panel silhouette', group: 'construction'},
      {label: 'Monogram', value: 'Raised black 3D MA embroidery', group: 'construction'},
      {label: 'Closure', value: 'Adjustable rear strap', group: 'sizing'},
      {label: 'Origin', value: 'Designed by MA Headware, Pakistan', group: 'origin'},
    ],
    sizeAndFit: {
      fitSummary: 'One size fits most — structured premium crown.',
      sizeRange: '54–61 cm adjustable circumference',
      crownHeight: 'Mid-profile structured front',
      brimLength: 'Pre-curved visor',
      adjustability: 'Adjustable rear strap closure',
      fitNotes: 'Message @ma_headware on Instagram for sizing guidance or to confirm availability.',
    },
    careInstructions: [...defaultVelvetCareInstructions],
    shippingAndReturns: {...defaultShippingAndReturns},
    relatedProductIds: ['velvet-maroon', 'brown', 'navy', 'black'],
    source: 'https://www.instagram.com/ma_headware/p/DgSOKRDIXtB/',
    seo: {
      metaTitle: 'MA Mocha Luxe — Sand × Mocha Velvet | MA Headware',
      metaDescription:
        'MA Mocha Luxe premium velvet cap in Sand × Mocha with raised black MA monogram and side statement embroidery.',
      ogImage: '/images/velvet-sand-studio.jpg',
      ogImageAlt: 'MA Mocha Luxe — Sand × Mocha',
      noIndex: false,
    },
  },
  ...[
    {id: 'navy', slug: 'signature-cap-navy', name: 'MA Midnight', colour: 'White × Navy Blue', hex: '#202b41', label: 'Navy Blue'},
    {id: 'black', slug: 'signature-cap-black', name: 'MA Monochrome', colour: 'White × Black', hex: '#222321', label: 'Black'},
    {id: 'brown', slug: 'signature-cap-brown', name: 'MA Sandstone', colour: 'White × Brown', hex: '#78513a', label: 'Brown'},
    {id: 'green', slug: 'signature-cap-green', name: 'MA Forest Edge', colour: 'White × Green', hex: '#193c31', label: 'Green'},
  ].map((p, index, list) => ({
    id: p.id,
    sku: 'MA-SIGNATURE-' + p.id.toUpperCase(),
    slug: p.slug,
    name: p.name,
    subtitle: 'White crown, contrasting ' + p.label.toLowerCase() + ' brim & raised MA monogram.',
    collection: 'signature',
    collectionTitle: 'The Signature Collection',
    colour: p.colour,
    hex: p.hex,
    price: 1200,
    compareAtPrice: 1500,
    isNew: false,
    badge: 'Signature',
    stockStatus: 'low-stock',
    stockQuantity: 10,
    urgency: {
      enabled: true,
      isLowStock: true,
      badgeText: 'Only 10 left',
      lowStockThreshold: 10,
      ctaLabel: 'Buy now',
      countdownEndsAt: null,
      note: 'Limited batch — ships across Pakistan',
    },
    discount: {
      enabled: true,
      label: '20% OFF',
      percentage: 20,
      amountOff: 300,
      savingsAmount: 300,
      promoCode: 'MA20',
      endsAt: null,
    },
    image: '/images/editorial-3-960.webp',
    crop: p.id,
    gallery: ['/images/editorial-3-960.webp', '/images/new-collection-4.jpg', '/images/new-collection-3.jpg'],
    images: [
      {
        url: '/images/editorial-3-960.webp',
        alt: p.name + ' — ' + p.colour + ' studio crop',
        caption: 'White crown paired with a ' + p.label.toLowerCase() + ' contrasting brim',
        isPrimary: true,
      },
      {
        url: '/images/new-collection-4.jpg',
        alt: 'The Signature Collection — all four colourways',
        caption: 'Part of the four-colourway Signature line-up',
        isPrimary: false,
      },
      {
        url: '/images/new-collection-3.jpg',
        alt: p.name + ' styled for everyday wear',
        caption: 'Everyday wear styling',
        isPrimary: false,
      },
    ],
    description:
      'The original MA statement. A white crown and contrasting ' + p.label.toLowerCase() + ' brim, finished with the embroidered monogram. Easy to work into your everyday rotation.',
    body: [
      {
        _type: 'block',
        _key: 'sig-body-' + p.id,
        style: 'normal',
        markDefs: [],
        children: [
          {
            _type: 'span',
            _key: 'sig-span-' + p.id,
            text: p.name + ' pairs a clean white crown with a contrasting ' + p.label.toLowerCase() + ' brim and raised MA monogram made for daily rotation.',
            marks: [],
          },
        ],
      },
    ],
    details: [
      'White crown with contrasting ' + p.label.toLowerCase() + ' brim',
      'Raised MA embroidery',
      'Curved brim',
      'Four original colourways',
    ],
    specifications: [
      {label: 'Material', value: 'Structured cotton twill', group: 'materials'},
      {label: 'Colourway', value: p.colour, group: 'materials'},
      {label: 'Monogram', value: 'Raised 3D MA front embroidery', group: 'construction'},
      {label: 'Brim', value: 'Pre-curved stitched visor', group: 'construction'},
      {label: 'Closure', value: 'Adjustable rear strap', group: 'sizing'},
    ],
    sizeAndFit: {
      fitSummary: 'One size fits most — classic everyday crown.',
      sizeRange: '54–61 cm adjustable circumference',
      crownHeight: 'Relaxed mid-profile crown',
      brimLength: 'Pre-curved visor',
      adjustability: 'Adjustable rear strap closure',
      fitNotes: 'Need help with sizing? Reach out to @ma_headware on Instagram before ordering.',
    },
    careInstructions: [...defaultCareInstructions],
    shippingAndReturns: {...defaultShippingAndReturns},
    relatedProductIds: [...list.filter((_, i) => i !== index).map((item) => item.id), 'velvet-maroon'],
    source: 'https://www.instagram.com/p/DdZTL8uoj6-/',
    seo: {
      metaTitle: p.name + ' — ' + p.colour + ' | MA Headware',
      metaDescription:
        'The original MA statement: ' + p.name + ' in ' + p.colour + '. A white crown and contrasting brim finished with the embroidered MA monogram.',
      ogImage: '/images/new-collection-4.jpg',
      ogImageAlt: p.name + ' — ' + p.colour,
      noIndex: false,
    },
  })),
];

function summarize(p) {
  return {
    id: p.id,
    sku: p.sku,
    slug: p.slug,
    name: p.name,
    subtitle: p.subtitle,
    collection: p.collection,
    colour: p.colour,
    hex: p.hex,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    isNew: p.isNew,
    badge: p.badge,
    stockStatus: p.stockStatus,
    stockQuantity: p.stockQuantity,
    urgency: p.urgency,
    discount: p.discount,
    image: p.image,
    crop: p.crop,
  };
}

const byId = new Map(rawProducts.map((p) => [p.id, p]));

export const products = rawProducts.map(({relatedProductIds, ...product}) => ({
  ...product,
  relatedProducts: (relatedProductIds || [])
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map(summarize),
}));

export const storeSettings = {
  storeName: 'MA Headware',
  tagline: 'Wear your statement.',
  currency: 'PKR',
  instagram: 'https://www.instagram.com/ma_headware/',
  // Orders come in on WhatsApp. Studio's store settings can override this number.
  whatsappNumber: '+92 346 1263386',
  supportEmail: '',
  shippingCharge: null,
  paymentMethods: [
    {
      key: 'cod',
      title: 'Cash on delivery',
      enabled: true,
      instructions: 'Pay when your order arrives. We will contact you to confirm the order and delivery charge.',
    },
    {
      key: 'bank',
      title: 'Bank transfer',
      enabled: true,
      accountTitle: '',
      accountNumber: '',
      bankName: '',
      instructions:
        'Payment details will be confirmed by MA Headware. Please wait for the verified account details before sending money.',
    },
    {
      key: 'easypaisa',
      title: 'Easypaisa',
      enabled: true,
      accountTitle: '',
      accountNumber: '',
      bankName: '',
      instructions:
        'Payment details will be confirmed by MA Headware. Please wait for the verified account details before sending money.',
    },
    {
      key: 'jazzcash',
      title: 'JazzCash',
      enabled: true,
      accountTitle: '',
      accountNumber: '',
      bankName: '',
      instructions:
        'Payment details will be confirmed by MA Headware. Please wait for the verified account details before sending money.',
    },
  ],
  defaultCareInstructions,
  defaultShippingAndReturns,
  defaultUrgency: {
    enabled: false,
    lowStockThreshold: 10,
    ctaLabel: 'Buy now',
    countdownEndsAt: null,
  },
  activePromotion: {
    enabled: true,
    label: 'Limited-Time Offer',
    bannerText: 'Limited batch launch — 20% off Signature Caps (only 10 left per colourway)',
    percentage: 20,
    amountOff: 300,
    promoCode: 'MA20',
    ctaLabel: 'Buy now',
    endsAt: null,
  },
  defaultSeo: {
    metaTitle: 'MA Headware — Wear your statement.',
    metaDescription: 'Premium velvet and two-tone signature caps by MA Headware. Delivered across Pakistan.',
    ogImage: '/images/new-collection-1.jpg',
    ogImageAlt: 'MA Headware velvet and signature caps',
    noIndex: false,
  },
};
