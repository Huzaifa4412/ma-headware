import {defineArrayMember, defineField} from 'sanity';

/**
 * Product gallery image array member.
 * Keeps `_type: 'image'` so existing Sanity image documents and import scripts remain compatible.
 */
export const productImageMember = () =>
  defineArrayMember({
    type: 'image',
    options: {hotspot: true},
    fields: [
      defineField({
        name: 'alt',
        title: 'Alternative text',
        type: 'string',
        description: 'Describe the cap angle, colour, and detail for accessibility and SEO.',
        validation: (rule) => rule.required(),
      }),
      defineField({
        name: 'caption',
        type: 'string',
        description: 'Optional caption shown beneath the photo in the Product Detail Page gallery.',
      }),
      defineField({
        name: 'isPrimary',
        type: 'boolean',
        initialValue: false,
        description: 'Mark as the primary hero photo if different from the first image.',
      }),
    ],
  });
