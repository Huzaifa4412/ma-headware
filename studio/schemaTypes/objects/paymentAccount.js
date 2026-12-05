import {defineField, defineType} from 'sanity';

export const paymentAccount = defineType({
  name: 'paymentAccount',
  type: 'object',
  fields: [
    defineField({
      name: 'key',
      type: 'string',
      options: {
        list: [
          {title: 'Cash on delivery', value: 'cod'},
          {title: 'Bank transfer', value: 'bank'},
          {title: 'Easypaisa', value: 'easypaisa'},
          {title: 'JazzCash', value: 'jazzcash'},
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'enabled',
      type: 'boolean',
      initialValue: true,
    }),
    defineField({
      name: 'bankName',
      type: 'string',
    }),
    defineField({
      name: 'accountTitle',
      type: 'string',
    }),
    defineField({
      name: 'accountNumber',
      title: 'Account number / IBAN',
      type: 'string',
    }),
    defineField({
      name: 'instructions',
      type: 'text',
    }),
  ],
  preview: {
    select: {
      title: 'title',
      subtitle: 'accountTitle',
    },
  },
});
