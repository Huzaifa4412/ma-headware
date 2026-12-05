import {defineField, defineType} from 'sanity';

export const promotion = defineType({
  name: 'promotion',
  title: 'Storewide promotion',
  type: 'object',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Enable storewide promotion',
      type: 'boolean',
      initialValue: false,
      description: 'Show the active promotional banner and offer details across the storefront.',
    }),
    defineField({
      name: 'label',
      title: 'Promotion badge / label',
      type: 'string',
      description: 'Short eyebrow or pill label (e.g. "Limited-Time Offer", "20% OFF").',
    }),
    defineField({
      name: 'bannerText',
      title: 'Banner message',
      type: 'string',
      description: 'Announcement copy shown in the top bar or hero promo callout.',
    }),
    defineField({
      name: 'percentage',
      title: 'Discount percentage (%)',
      type: 'number',
      description: 'Optional storewide discount percentage (0–90).',
      validation: (rule) => rule.min(0).max(90),
    }),
    defineField({
      name: 'amountOff',
      title: 'Fixed amount off (PKR)',
      type: 'number',
      description: 'Optional flat PKR discount.',
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({
      name: 'promoCode',
      title: 'Promo code',
      type: 'string',
      description: 'Optional active promo code (e.g. "MA20").',
    }),
    defineField({
      name: 'ctaLabel',
      title: 'Banner CTA label',
      type: 'string',
      description: 'Optional call-to-action text (e.g. "Buy now", "Shop offer").',
    }),
    defineField({
      name: 'endsAt',
      title: 'Promotion ends at',
      type: 'datetime',
      description: 'Optional date/time when this promotion ends.',
    }),
  ],
});
