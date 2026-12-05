import {defineField, defineType} from 'sanity';

export const sizeAndFit = defineType({
  name: 'sizeAndFit',
  title: 'Size & fit',
  type: 'object',
  fields: [
    defineField({
      name: 'fitSummary',
      type: 'string',
      description: 'Short fit overview (e.g. "One size fits most — relaxed unstructured crown").',
    }),
    defineField({
      name: 'sizeRange',
      type: 'string',
      description: 'Adjustable circumference range (e.g. "54–61 cm (21.25\"–24\")").',
    }),
    defineField({
      name: 'crownHeight',
      type: 'string',
      description: 'Crown profile or depth (e.g. "Low-to-mid profile, approx. 11 cm").',
    }),
    defineField({
      name: 'brimLength',
      type: 'string',
      description: 'Visor / brim length (e.g. "7 cm pre-curved visor").',
    }),
    defineField({
      name: 'adjustability',
      type: 'string',
      description: 'Strap or closure mechanism (e.g. "Adjustable strap with antique brass buckle").',
    }),
    defineField({
      name: 'fitNotes',
      type: 'text',
      rows: 3,
      description: 'Additional fit, comfort, or styling guidance for shoppers.',
    }),
  ],
});
