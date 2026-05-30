# scaffolding/

Drop-in source files for the Astro project. Copied into `site/` by `bootstrap.sh`.

**Don't edit `site/` directly** — your changes will be overwritten by the next
`bootstrap.sh --overlay-only`. Make changes here, then re-run bootstrap.

## Layout

- `astro.config.mjs` — Astro config (static, MDX, sitemap, Cloudflare adapter optional)
- `src/styles/global.css` — terminal theme; CSS variables for palette + mono stack
- `src/layouts/Terminal.astro` — base layout (head + main + terminal + perf badge)
- `src/components/Terminal.astro` — in-page CLI (commands + history + autocomplete)
- `src/components/PerfBudget.astro` — live page-weight + LCP badge
- `src/components/demos/` — one demo per flagship project
  - `LockfreeDemo.astro` — animated MPMC ring buffer with padding toggle
  - `RlFuzzerChart.astro` — SVG coverage-growth chart
  - `CostAuditChart.astro` — bar chart of real cost-audit numbers
  - `CfChatbotEmbed.astro` — iframe to the live CF deployment + fallback
- `src/content/config.ts` — content-collection schemas (projects, oss)
- `src/content/projects/*.md` — per-project content + frontmatter (slug, repo, demo binding)
- `src/content/oss/*.md` — per-PR content + frontmatter (state, stats)
- `src/pages/` — routes
  - `index.astro` — landing page
  - `about.astro`, `contact.astro`
  - `oss.astro` — auto-rendered from the oss collection
  - `projects/index.astro` — auto-rendered from the projects collection
  - `projects/[slug].astro` — dynamic per-project page with optional demo
- `public/favicon.svg` — minimal `$` favicon

## Adding a new project

1. Add `src/content/projects/<slug>.md` (mirror an existing one — schema in `src/content/config.ts`).
2. If it warrants a demo, add `src/components/demos/<Demo>.astro` and update the `demo` enum + the switch in `pages/projects/[slug].astro`.
3. Rebuild via `./bootstrap.sh --overlay-only` from the parent dir, then `cd site && npm run dev`.
