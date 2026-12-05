import {defineArrayMember, defineField, defineType} from 'sanity';
import {TagIcon} from '@sanity/icons/Tag';
import {productImageMember} from './objects/productImage.js';

export const product = defineType({
  name: 'product',
  title: 'Products',
  type: 'document',
  icon: TagIcon,
  groups: [
    {name: 'identity', title: 'Identity & Pricing', default: true},
    {name: 'media', title: 'Media'},
    {name: 'details', title: 'PDP Details & Specs'},
    {name: 'merchandising', title: 'Sizing, Care & Shipping'},
    {name: 'seo', title: 'SEO'},
  ],
  fields: [
    defineField({
      name: 'name',
      type: 'string',
      group: 'identity',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'subtitle',
      title: 'Subtitle / tagline',
      type: 'string',
      group: 'identity',
      description: 'Short editorial tagline shown beneath the product title on the Product Detail Page.',
    }),
    defineField({
      name: 'sku',
      title: 'SKU / import key',
      type: 'string',
      group: 'identity',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'storefrontId',
      type: 'string',
      group: 'identity',
      description: 'Stable cart identifier. Do not change after launch.',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      group: 'identity',
      options: {
        source: (doc) => `${doc.name || ''} ${doc.colour || ''}`.trim(),
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'collection',
      type: 'reference',
      group: 'identity',
      to: [{type: 'collection'}],
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'colour',
      type: 'string',
      group: 'identity',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'hex',
      title: 'Colour swatch',
      type: 'string',
      group: 'identity',
      validation: (rule) => rule.regex(/^#[0-9a-fA-F]{6}$/),
    }),
    defineField({
      name: 'price',
      title: 'Price (PKR)',
      type: 'number',
      group: 'identity',
      description: 'Leave blank until the price is confirmed. Products without a price cannot be purchased.',
      validation: (rule) => rule.integer().positive(),
    }),
    defineField({
      name: 'compareAtPrice',
      title: 'Compare-at price (PKR)',
      type: 'number',
      group: 'identity',
      description: 'Optional original price shown struck through when discounted.',
      validation: (rule) =>
        rule
          .integer()
          .positive()
          .custom((value, context) => {
            const price = context.document?.price;
            if (value !== undefined && price !== undefined && value <= price) {
              return 'Compare-at price must be greater than the current price.';
            }
            return true;
          }),
    }),
    defineField({
      name: 'isNew',
      type: 'boolean',
      group: 'identity',
      initialValue: false,
    }),
    defineField({
      name: 'badge',
      type: 'string',
      group: 'identity',
      description: 'Optional PDP or product card badge (e.g. "New Drop", "Limited Run", "Signature").',
    }),
    defineField({
      name: 'stockStatus',
      type: 'string',
      group: 'identity',
      options: {
        list: [
          {title: 'Available', value: 'available'},
          {title: 'Low stock', value: 'low-stock'},
          {title: 'Sold out', value: 'sold-out'},
        ],
        layout: 'radio',
      },
      initialValue: 'available',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'stockQuantity',
      type: 'number',
      group: 'identity',
      description: 'Optional quantity limit. Leave blank when stock is confirmed manually.',
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({
      name: 'urgency',
      title: 'Urgency & scarcity',
      type: 'urgency',
      group: 'identity',
      description: 'Low-stock badges, countdown, and CTA urgency overrides for this cap.',
    }),
    defineField({
      name: 'discount',
      title: 'Discount & offer',
      type: 'discount',
      group: 'identity',
      description: 'Optional offer badge. Works together with the compare-at price above.',
    }),
    defineField({
      name: 'images',
      type: 'array',
      group: 'media',
      of: [productImageMember()],
      validation: (rule) => rule.required().min(1),
    }),
    defineField({
      name: 'legacyCrop',
      title: 'Original montage crop',
      type: 'string',
      group: 'media',
      description: 'Only for original imported photos.',
      options: {list: ['navy', 'black', 'brown', 'green']},
    }),
    defineField({
      name: 'description',
      type: 'text',
      rows: 4,
      group: 'details',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'body',
      title: 'Editorial body',
      type: 'blockContent',
      group: 'details',
      description: 'Optional rich text narrative and craftsmanship notes for the Product Detail Page.',
    }),
    defineField({
      name: 'details',
      title: 'Highlights & details',
      type: 'array',
      group: 'details',
      of: [defineArrayMember({type: 'string'})],
      description: 'Concise bullet-point highlights shown on the Product Detail Page.',
    }),
    defineField({
      name: 'specifications',
      type: 'array',
      group: 'details',
      of: [defineArrayMember({type: 'specificationItem'})],
      description: 'Structured key/value attributes (Material, Crown, Brim, Closure, Weight, Origin, etc.).',
    }),
    defineField({
      name: 'sizeAndFit',
      type: 'sizeAndFit',
      group: 'merchandising',
    }),
    defineField({
      name: 'careInstructions',
      type: 'array',
      group: 'merchandising',
      of: [defineArrayMember({type: 'string'})],
      description: 'Care steps for this cap. Falls back to Store Settings defaults if omitted.',
    }),
    defineField({
      name: 'shippingAndReturns',
      type: 'shippingAndReturns',
      group: 'merchandising',
      description: 'Product-specific shipping and returns copy. Falls back to Store Settings defaults if omitted.',
    }),
    defineField({
      name: 'relatedProducts',
      type: 'array',
      group: 'merchandising',
      of: [
        defineArrayMember({
          type: 'reference',
          to: [{type: 'product'}],
          options: {
            disableNew: true,
            filter: ({document}) => {
              const id = document?._id?.replace(/^drafts\./, '');
              return id ? {filter: '_id != $id', params: {id}} : {};
            },
          },
        }),
      ],
      validation: (rule) => rule.unique().max(6),
      description: 'Curated caps to recommend on this Product Detail Page (up to 6).',
    }),
    defineField({
      name: 'source',
      title: 'Original Instagram post',
      type: 'url',
      group: 'merchandising',
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seo',
      group: 'seo',
    }),
  ],
  preview: {
    select: {
      title: 'name',
      subtitle: 'colour',
      media: 'images.0',
    },
  },
});
