import {defineField, defineType} from 'sanity';

export const discount = defineType({
  name: 'discount',
  title: 'Discount & offer',
  type: 'object',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Enable discount',
      type: 'boolean',
      initialValue: false,
      description: 'Show discount badge and savings callout on product cards and the PDP.',
    }),
    defineField({
      name: 'label',
      title: 'Offer label',
      type: 'string',
      description: 'Short discount badge or label (e.g. "Launch offer", "20% OFF").',
    }),
    defineField({
      name: 'percentage',
      title: 'Discount percentage (%)',
      type: 'number',
      description: 'Optional percentage off (0–90). Computed from compare-at price when omitted.',
      validation: (rule) => rule.min(0).max(90),
    }),
    defineField({
      name: 'amountOff',
      title: 'Fixed amount off (PKR)',
      type: 'number',
      description: 'Optional flat PKR savings when not using compare-at pricing.',
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({
      name: 'promoCode',
      title: 'Promo code',
      type: 'string',
      description: 'Optional code customers can reference or apply (e.g. "MA20").',
    }),
    defineField({
      name: 'endsAt',
      title: 'Offer ends at',
      type: 'datetime',
      description: 'Optional date/time when this discount expires.',
    }),
  ],
});
