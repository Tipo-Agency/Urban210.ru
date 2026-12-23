import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Статьи блога: src/content/blog/<slug>.md
const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(200),
    date: z.coerce.date(),
    // Дата заметной правки: идёт в dateModified и lastmod
    updated: z.coerce.date().optional(),
    // Статья о направлении клуба: под обложкой появляется полоса с ценой, адресом и записью
    service: z.object({ name: z.string(), kind: z.enum(['group', 'spa']) }).optional(),
    image: z.string().default('/images/zal.jpg'),
    category: z.string().default('Начинающим'),
    keywords: z.array(z.string()).default([]),
    cta: z.string().default('Оставить заявку'),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
  }),
});

export const collections = { blog };
