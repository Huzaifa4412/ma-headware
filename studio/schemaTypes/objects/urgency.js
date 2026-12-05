import {defineField, defineType} from 'sanity';

export const urgency = defineType({
  name: 'urgency',
  title: 'Urgency & scarcity',
  type: 'object',
  fields: [
    defineField({
      name: 'enabled',
      title: 'Enable urgency messaging',
      type: 'boolean',
      initialValue: false,
      description: 'Show low-stock scarcity badges, countdowns, and high-intent CTA copy.',
    }),
    defineField({
      name: 'badgeText',
      title: 'Badge text',
      type: 'string',
      description: 'Short scarcity label (e.g. "Only 10 left", "Limited batch").',
    }),
    defineField({
      name: 'lowStockThreshold',
      title: 'Low-stock threshold',
      type: 'number',
      initialValue: 10,
      description: 'Show low-stock urgency automatically when stockQuantity is at or below this count.',
      validation: (rule) => rule.integer().min(1),
    }),
    defineField({
      name: 'ctaLabel',
      title: 'Primary CTA label',
      type: 'string',
      description: 'Action button label (e.g. "Buy now", "Order now").',
    }),
    defineField({
      name: 'countdownEndsAt',
      title: 'Countdown ends at',
      type: 'datetime',
      description: 'Optional ISO date/time when this limited offer window closes.',
    }),
    defineField({
      name: 'note',
      title: 'Urgency note',
      type: 'string',
      description: 'Supporting note near the CTA (e.g. "Limited batch — ships across Pakistan").',
    }),
  ],
});
