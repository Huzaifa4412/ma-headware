import {defineField, defineType} from 'sanity';

// Older fields the storefront does not read. They stay visible only while they
// still hold a value, so editors can see and clear it.
const unusedField = ({value}) => value === undefined || value === null || value === '';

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
      description: 'Shows the promotion label and button in the home page hero until the end time.',
    }),
    defineField({
      name: 'label',
      title: 'Promotion badge / label',
      type: 'string',
      description:
        'Short pill label (e.g. "Limited-Time Offer"). Prices do not change by themselves: only promise a saving the product prices really give.',
    }),
    defineField({
      name: 'bannerText',
      title: 'Banner message — not used',
      type: 'string',
      description: 'Not used on the website. Clear this value.',
      hidden: unusedField,
    }),
    defineField({
      name: 'percentage',
      title: 'Discount percentage (%) — not used',
      type: 'number',
      description: 'Not used on the website. Clear this value.',
      hidden: unusedField,
    }),
    defineField({
      name: 'amountOff',
      title: 'Fixed amount off (PKR) — not used',
      type: 'number',
      description: 'Not used on the website. Clear this value.',
      hidden: unusedField,
    }),
    defineField({
      name: 'promoCode',
      title: 'Promo code — not used',
      type: 'string',
      description: 'Not used on the website. Clear this value.',
      hidden: unusedField,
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
