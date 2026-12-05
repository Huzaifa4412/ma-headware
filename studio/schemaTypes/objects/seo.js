import {defineField, defineType} from 'sanity';

export const seo = defineType({
  name: 'seo',
  title: 'SEO',
  type: 'object',
  fields: [
    defineField({
      name: 'metaTitle',
      title: 'Meta title',
      type: 'string',
      description: 'Overrides the default page title (recommended 50–60 characters).',
      validation: (rule) => rule.max(70).warning('Keep meta title under 70 characters.'),
    }),
    defineField({
      name: 'metaDescription',
      title: 'Meta description',
      type: 'text',
      rows: 3,
      description: 'Summary shown in search results (recommended 120–160 characters).',
      validation: (rule) => rule.max(165).warning('Keep meta description under 165 characters.'),
    }),
    defineField({
      name: 'ogImage',
      title: 'Open Graph image',
      type: 'image',
      options: {hotspot: true},
      description: 'Social sharing image (1200×630 recommended). Falls back to primary image.',
      fields: [
        defineField({
          name: 'alt',
          title: 'Alternative text',
          type: 'string',
        }),
      ],
    }),
    defineField({
      name: 'noIndex',
      title: 'Hide from search engines',
      type: 'boolean',
      initialValue: false,
      description: 'Enable to add a noindex directive to this page.',
    }),
  ],
});
