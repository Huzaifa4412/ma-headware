import {defineField, defineType} from 'sanity';

// The storefront shows a discount only when the product's compare-at price is
// higher than its price, so the badge always matches the price shoppers see.
const hasCompareAtDiscount = (document) =>
  Number.isInteger(document?.price) &&
  Number.isInteger(document?.compareAtPrice) &&
  document.compareAtPrice > document.price;

// Older fields the storefront no longer reads. They stay visible only while
// they still hold a value, so editors can see and clear it.
const unusedField = ({value}) => value === undefined || value === null || value === '';
const UNUSED_NOTE = 'Not used on the website. Clear this value; set a compare-at price instead.';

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
      description:
        'Shows the discount badge and savings on product cards and the product page. ' +
        'Needs a compare-at price higher than the price; the saving is worked out from those two prices.',
      validation: (rule) =>
        rule
          .custom((enabled, context) =>
            enabled && !hasCompareAtDiscount(context.document)
              ? 'No discount will show: set a compare-at price higher than the price.'
              : true,
          )
          .warning(),
    }),
    defineField({
      name: 'label',
      title: 'Offer label',
      type: 'string',
      description: 'Short badge text (e.g. "Launch offer"). Leave blank to show the real saving, e.g. "20% OFF".',
    }),
    defineField({
      name: 'endsAt',
      title: 'Offer ends at',
      type: 'datetime',
      description:
        'Optional. After this time the badge and countdown disappear. The price does not change by itself: set it back when the offer ends.',
    }),
    defineField({
      name: 'percentage',
      title: 'Discount percentage (%) — not used',
      type: 'number',
      description: UNUSED_NOTE,
      hidden: unusedField,
    }),
    defineField({
      name: 'amountOff',
      title: 'Fixed amount off (PKR) — not used',
      type: 'number',
      description: UNUSED_NOTE,
      hidden: unusedField,
    }),
    defineField({
      name: 'promoCode',
      title: 'Promo code — not used',
      type: 'string',
      description: 'Not used on the website. Clear this value.',
      hidden: unusedField,
    }),
  ],
});
