import {defineField, defineType} from 'sanity';
import {ImagesIcon} from '@sanity/icons/Images';

export const collection = defineType({
  name: 'collection',
  title: 'Collections',
  type: 'document',
  icon: ImagesIcon,
  fields: [
    defineField({
      name: 'title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'key',
      type: 'string',
      description: 'Stable collection key used by storefront routes and filters (e.g. suede, signature).',
      validation: (rule) =>
        rule
          .required()
          .regex(/^[a-z0-9-]+$/, {name: 'kebab-case'})
          .error('Use lowercase letters, numbers, and hyphens only.'),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      options: {source: 'title'},
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'subtitle',
      type: 'string',
    }),
    defineField({
      name: 'description',
      type: 'text',
      rows: 3,
    }),
    defineField({
      name: 'image',
      type: 'image',
      options: {hotspot: true},
      fields: [
        defineField({
          name: 'alt',
          title: 'Alternative text',
          type: 'string',
        }),
      ],
    }),
    defineField({
      name: 'featured',
      type: 'boolean',
      initialValue: false,
      description: 'Highlight this collection in storefront featured placements.',
    }),
    defineField({
      name: 'sortOrder',
      type: 'number',
      description: 'Optional display priority (lower numbers appear first).',
      validation: (rule) => rule.integer().min(0),
    }),
    defineField({
      name: 'seo',
      title: 'SEO',
      type: 'seo',
    }),
  ],
  preview: {
    select: {
      title: 'title',
      subtitle: 'key',
      media: 'image',
    },
  },
});
