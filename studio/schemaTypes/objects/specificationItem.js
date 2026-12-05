import {defineField, defineType} from 'sanity';

export const specificationItem = defineType({
  name: 'specificationItem',
  title: 'Specification',
  type: 'object',
  fields: [
    defineField({
      name: 'label',
      type: 'string',
      description: 'Attribute name (e.g. Material, Crown, Brim, Closure, Weight, Origin).',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'value',
      type: 'string',
      description: 'Attribute value (e.g. 100% brushed cotton suede, Unstructured 6-panel).',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'group',
      type: 'string',
      description: 'Optional grouping for structured specification tables.',
      options: {
        list: [
          {title: 'Materials', value: 'materials'},
          {title: 'Construction', value: 'construction'},
          {title: 'Fit & Sizing', value: 'sizing'},
          {title: 'Origin & Care', value: 'origin'},
        ],
      },
    }),
  ],
  preview: {
    select: {
      title: 'label',
      subtitle: 'value',
    },
  },
});
