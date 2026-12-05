import {defineField, defineType} from 'sanity';

export const shippingAndReturns = defineType({
  name: 'shippingAndReturns',
  title: 'Shipping & returns',
  type: 'object',
  fields: [
    defineField({
      name: 'dispatchWindow',
      type: 'string',
      description: 'Handling time before dispatch (e.g. "Dispatched within 1–2 business days").',
    }),
    defineField({
      name: 'deliveryEstimate',
      type: 'string',
      description: 'Expected transit window (e.g. "2–4 business days across Pakistan").',
    }),
    defineField({
      name: 'shippingNote',
      type: 'text',
      rows: 2,
      description: 'Delivery fee and confirmation guidance.',
    }),
    defineField({
      name: 'returnsPolicy',
      type: 'text',
      rows: 3,
      description: 'Return and exchange guidance for customers.',
    }),
  ],
});
