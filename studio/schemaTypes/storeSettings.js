import {defineArrayMember, defineField, defineType} from 'sanity';
import {CogIcon} from '@sanity/icons/Cog';

export const storeSettings = defineType({
  name: 'storeSettings',
  title: 'Store settings',
  type: 'document',
  icon: CogIcon,
  groups: [
    {name: 'brand', title: 'Storefront & Contact', default: true},
    {name: 'pdpDefaults', title: 'PDP Defaults'},
    {name: 'payments', title: 'Shipping & Payments'},
    {name: 'seo', title: 'Default SEO'},
  ],
  fields: [
    defineField({
      name: 'storeName',
      type: 'string',
      group: 'brand',
    }),
    defineField({
      name: 'tagline',
      type: 'string',
      group: 'brand',
    }),
    defineField({
      name: 'instagram',
      type: 'url',
      group: 'brand',
    }),
    defineField({
      name: 'whatsappNumber',
      title: 'WhatsApp order number',
      type: 'string',
      group: 'brand',
      description:
        'Every "Order on WhatsApp" button opens a chat with this number, with the cap, quantity and price filled in. ' +
        'International format, e.g. +92 331 8731586. Left empty, the site uses +92 331 8731586.',
      validation: (rule) =>
        rule.custom((value) =>
          !value || /^\+?[\d\s-]{10,16}$/.test(value) ? true : 'Use digits in international format, e.g. +92 331 8731586',
        ),
    }),
    defineField({
      name: 'supportEmail',
      type: 'string',
      group: 'brand',
      validation: (rule) => rule.email(),
    }),
    defineField({
      name: 'currency',
      type: 'string',
      group: 'brand',
      initialValue: 'PKR',
    }),
    defineField({
      name: 'shippingCharge',
      title: 'Delivery charge (PKR)',
      type: 'number',
      group: 'payments',
      description:
        'Blank means the charge must be confirmed with the customer. Set 0 only when shipping is genuinely free.',
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({
      name: 'paymentMethods',
      type: 'array',
      group: 'payments',
      of: [defineArrayMember({type: 'paymentAccount'})],
      validation: (rule) =>
        rule
          .required()
          .min(1)
          .custom(
            (items) =>
              !items ||
              new Set(items.map((item) => item.key)).size === items.length ||
              'Each payment method can appear only once.',
          ),
    }),
    defineField({
      name: 'defaultShippingAndReturns',
      title: 'Default shipping & returns',
      type: 'shippingAndReturns',
      group: 'pdpDefaults',
      description: 'Used on Product Detail Pages when a product does not define custom shipping or returns copy.',
    }),
    defineField({
      name: 'defaultCareInstructions',
      type: 'array',
      group: 'pdpDefaults',
      of: [defineArrayMember({type: 'string'})],
      description: 'Fallback care instructions for Product Detail Pages.',
    }),
    defineField({
      name: 'defaultUrgency',
      title: 'Default urgency settings',
      type: 'urgency',
      group: 'pdpDefaults',
      description: 'Store-wide low-stock threshold, default urgency badge, and CTA label.',
    }),
    defineField({
      name: 'activePromotion',
      title: 'Active storewide promotion',
      type: 'promotion',
      group: 'pdpDefaults',
      description: 'Optional active discount banner, offer label, and promo code.',
    }),
    defineField({
      name: 'defaultSeo',
      title: 'Default SEO',
      type: 'seo',
      group: 'seo',
      description: 'Fallback metadata for storefront pages without custom SEO fields.',
    }),
  ],
  preview: {
    prepare: () => ({title: 'MA Headware store settings'}),
  },
});
