import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Projects — one .md per flagship project (see content/projects/*.md)
// Astro 6 Content Layer: glob loader instead of the deprecated `type: 'content'`.
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    slug: z.string(),
    title: z.string(),
    stack: z.string(),
    loc: z.number().int().optional(),
    repo: z.string(),         // github.com/user/repo
    demo: z.enum(['lockfree', 'rl-fuzzer', 'cost-audit', 'cf-chatbot', 'sqlite', 'none']).default('none'),
    order: z.number().int(),  // display order on the index
    featured: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    summary: z.string().max(280), // 1-line description, shown on lists
  }),
});

// OSS — one .md per PR. State enforced.
const oss = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/oss' }),
  schema: z.object({
    repo: z.string(),                         // cloudflare/pingora
    pr: z.number().int(),                     // 89826
    title: z.string(),
    state: z.enum(['merged', 'closed', 'open']),
    additions: z.number().int(),
    deletions: z.number().int(),
    files: z.number().int().optional(),
    createdAt: z.coerce.date(),               // ISO date (YAML auto-parses bare dates to Date)
    closedAt: z.coerce.date().optional(),
    url: z.string().url(),
    one_liner: z.string().max(200),
  }),
});

export const collections = { projects, oss };
