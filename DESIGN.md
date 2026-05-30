# portfolio-site — Design Doc

Decisions made 2026-05-29 by Shreyas. This doc is the rationale; the code in `scaffolding/` is the realization.

## 1. The brief

Build a portfolio site that:
1. Looks **aesthetic** — not generic-template-y.
2. **Demonstrates system-level skill in the design itself**, not just by describing it.
3. **Composable hosting** — produces a static bundle deployable anywhere (Cloudflare Pages, bare-metal nginx, VPS, VM).
4. Surfaces his real projects + verified credentials, not invented claims.

## 2. Aesthetic: terminal / hacker

Chosen over Linear-style minimal modern, retro CRT, and a hybrid toggle. Rationale:

- **It IS the systems-engineer signal.** A site that navigates via `ls`, `cd`, `cat` says "I think in terminals" without needing to claim it.
- **Self-reinforcing**: the design constraint (mono font, dark bg, narrow columns) drives the page weight down naturally, which then becomes a credibility marker (see §3).
- **Cheap to build well**: no images, no fancy fonts, no design system. CSS variables for theme + 4-5 components + system fonts.
- **Memorable for hiring managers**: in 2026, most SWE portfolios are Next.js + Tailwind UI clones. Terminal stands out.

### Concrete look

- Background: `#0a0e14` (near-black, slightly cooler than pure black)
- Foreground: `#cbccc6` (off-white, easier on eyes than `#fff`)
- Accent green: `#bae67e` (prompt, links, success)
- Accent yellow: `#ffd580` (highlights, warnings)
- Accent red: `#f28779` (errors, the "leave" command)
- Accent blue: `#73d0ff` (info, file types)
- Font: `JetBrains Mono`, `Fira Code`, `Berkeley Mono`, system mono fallback
- Single column, max-width ~70ch, no images except inline SVGs for demos
- Cursor block that blinks on the active prompt line

### Navigation

Three modes, in order of priority:

1. **Direct URLs**: `/projects/lockfree-queue`, `/about`, etc. Work without JS. (Astro static rendering.)
2. **In-page CLI**: a terminal input on every page where you type `ls`, `cd projects/lockfree-queue`, `cat about`, `clear`. Recognized commands trigger a normal navigation to the target page. (We deliberately do NOT ship Astro's `<ClientRouter />` / view transitions — a full static-page load is already sub-100ms here and keeps the JS budget near zero. Revisit only if instant-nav proves worth the bundle.)
3. **Plain links**: the page body renders clickable underlined links (`ls` listings, footers) so non-keyboard / JS-off users can navigate. Accessibility-first; the terminal is a layer on top, not a barrier. (The terminal's own command *output* is plain text — links live in the static page body, not in the command echo.)

Keyboard shortcuts:
- `/` focus the terminal input
- `Esc` clear input
- `Tab` autocompletion
- `↑/↓` command history
- `Ctrl+L` clear screen

## 3. "System-level skill in design" — the load-bearing claim

The site must DO what it CLAIMS. Concretely:

### 3.1 Perf-budget badge (sticky footer)

A live readout pinned to bottom-right showing:
- **Bytes transferred** this page (`window.performance.getEntries()` sum)
- **LCP** (Largest Contentful Paint via `PerformanceObserver`)
- **Budget status**: green ≤ budget, red over

Budget per page type (the single source of truth — mirrored in `CLAUDE.md` hard rule #3 and wired via the `budgetKB`/`budgetLcpMs` props on the `Terminal` layout):
- Index: ≤ 30 KB transferred
- Project pages: ≤ 80 KB transferred (demos can be heavier)
- About / contact: ≤ 20 KB
- LCP ≤ 200 ms on every page (enforced budget; 150 ms is the aspiration, but the badge measures the *visitor's* real device/network, so we don't flash red on a slow phone)

The badge is a real measurement, not a static label. Reviewers (or curious users) can verify in DevTools. Per-page budgets are passed from each page into the layout, e.g. `<Terminal title="…" budgetKB={80}>` on project pages — the default is the index budget (30 KB / 200 ms).

### 3.2 No tracking, no third-party JS

No Google Analytics, no Vercel Analytics, no Hotjar, no Sentry. The "Network" tab in DevTools shows only the page's own domain (or the Cloudflare CDN edge). This is visible verification of the claim.

If we ever need analytics, use Cloudflare Web Analytics — privacy-first, no cookies, server-side. But default is none.

### 3.3 One live systems demo per flagship project

Each flagship project page has a small interactive demo that the visitor can play with. Not toy demos — small visualizations of the actual concept. This is the "show, don't tell" beat.

| Project | Demo |
|---|---|
| `lockfree-queue` | Animated SVG MPMC ring buffer: 8 slots, 2 producers, 2 consumers, per-slot sequence numbers. Step through enqueues/dequeues. Toggle: with-padding vs without (visualize false sharing). |
| `rl-fuzzer` | SVG line chart of edge-coverage growth: M0_0, M1_1, M1_2, M2 vs vanilla AFL++ baseline. Real numbers from the README. Tooltip on hover shows the cell config. |
| `llm-fuzzing` | SVG horizontal bar chart of `cost_audit` output: $86.25 Anthropic, $13.83 LiteLLM, $100.09 total over 14,161 calls. Pluck values from a YAML constant. |
| `cf_ai_chatbot` | An `<iframe>` to the live deployment (`main.cloudflare-ai-assistant.pages.dev`) with a fallback static screenshot + a short demo prompt. |
| `sqlite-clone-zig` | (Optional) Animated B-tree page-walk: show a small DB file, the 100-byte header, page-type byte (0x05 vs 0x0D), schema page walking. |

Cards-only (no demo) for the rest. The demo budget is high-attention engineering; not every project needs one.

### 3.4 Page-source as a feature

Add a `view-source` command in the terminal that prints the actual source of the current page (or links to GitHub). This is the same self-referential signal: "the page you see IS the code."

### 3.5 Sub-1-second cold load

Lighthouse score ≥ 95 on every page. Verified via the CI job (`.github/workflows/lighthouse.yml`) that fails the build if any metric regresses. The CI badge can live in the README so reviewers see it.

## 4. Architecture

### Stack choice: Astro 6 (requires Node 22+)

Why Astro over Next.js / SvelteKit / vanilla HTML:

- **Static by default**, hybrid SSR available later if we need a backend.
- **Islands architecture**: each demo is its own `<island>` that hydrates only when visible. No global JS framework cost.
- **Native MDX support**: project content as Markdown with embedded components.
- **Content Collections**: type-safe data layer for projects, OSS PRs, posts.
- **Deploys to Cloudflare Pages in one command** via `@astrojs/cloudflare`.
- **TypeScript-first** with great DX.
- **Tiny output**: no global runtime; each component ships only what it needs.

Why not Next.js: ships React + Next runtime even for static pages; harder to keep under the 30KB budget.
Why not pure HTML: no content-collection ergonomics; manual data wiring is painful at the 8-project scale.

### Directory layout (after `bootstrap.sh`)

```
portfolio-site/
├── DESIGN.md              # this file
├── DEPLOYMENT.md          # 4 hosting targets
├── bootstrap.sh           # creates site/ from scaffolding/
├── scaffolding/           # drop-in source files (see below)
│   ├── src/
│   │   ├── components/
│   │   │   ├── Terminal.astro        # the CLI input + history + router (logic inlined, no lib/)
│   │   │   ├── PerfBudget.astro      # sticky perf-budget badge (PerformanceObserver inlined)
│   │   │   └── demos/                # interactive demos (Astro + minimal JS islands)
│   │   │       ├── LockfreeDemo.astro
│   │   │       ├── RlFuzzerChart.astro
│   │   │       ├── CostAuditChart.astro
│   │   │       └── CfChatbotEmbed.astro
│   │   ├── content.config.ts         # content collections (Astro 6 glob loader; lives at src/ root)
│   │   ├── content/
│   │   │   ├── projects/             # one .md per project
│   │   │   │   ├── lockfree-queue.md
│   │   │   │   ├── rl-fuzzer.md
│   │   │   │   ├── llm-fuzzing.md
│   │   │   │   ├── cf-ai-chatbot.md
│   │   │   │   ├── sqlite-clone-zig.md
│   │   │   │   ├── python-redis-clone.md
│   │   │   │   ├── architects-gauntlet.md
│   │   │   │   └── project-metis.md
│   │   │   └── oss/                  # one .md per PR (clickhouse-89826, scylladb-26920/27023)
│   │   │       ├── clickhouse-89826.md
│   │   │       ├── scylladb-26920.md
│   │   │       └── scylladb-27023.md
│   │   ├── layouts/
│   │   │   └── Terminal.astro        # base layout: dark theme, terminal frame, budget props
│   │   ├── pages/
│   │   │   ├── index.astro           # landing
│   │   │   ├── about.astro
│   │   │   ├── contact.astro
│   │   │   ├── oss.astro             # merged + closed PRs
│   │   │   ├── 404.astro             # terminal-style "no such file or directory"
│   │   │   └── projects/
│   │   │       ├── index.astro       # project list
│   │   │       └── [slug].astro      # dynamic project page from content collection
│   │   └── styles/
│   │       └── global.css            # CSS variables, terminal theme, mono font stack
│   └── public/
│       ├── favicon.svg               # simple monospace "$" mark
│       └── robots.txt                # allow-all + sitemap pointer
└── site/                  # GENERATED by bootstrap.sh — the actual Astro project
    └── ...
```

### Content as the source of truth

Each project is a markdown file with frontmatter:

```yaml
---
slug: lockfree-queue
title: Lock-Free MPMC Queue
stack: C++ / concurrency / CI-CD
loc: 2080
repo: github.com/shreyasganesh0/lockfree-queue
demo: lockfree    # maps to demos/LockfreeDemo.astro
order: 1          # display order
featured: true
tags: [systems, concurrency, memory-ordering]
---

Body content (markdown). What I built, what I learned, the
defensible-in-interview parts. Embedded components allowed.
```

The list pages (`/projects/`) render from this collection. Per-project pages route via `pages/projects/[slug].astro`.

### The terminal as a component, not a framework

`Terminal.astro` is just an `<input>` plus a small inlined TypeScript `<script>` (~3KB, no separate `lib/`) that:
- Maintains command history in `localStorage`
- Routes recognized commands (`ls`, `cd`, `cat`, `whoami`, `view-source`, `clear`, `help`, `contact`, `about`) to JS-driven nav (no full reload)
- Falls back to "command not found" with a helpful suggestion (`Did you mean: ls`)
- Plain links remain functional with JS off (Astro static-renders the page)

## 5. Content plan (what goes where)

### `/` (index)

```
$ whoami
shreyas ganesh
MS ECE, University of Florida (May 2026)
Systems / Distributed / DB engineer — currently doing OSS at <ClickHouse>
                                      and research on <LLM-guided fuzzing>

$ ls
about/          # who I am
projects/       # what I build (8 flagship)
oss/            # merged + open OSS PRs
contact/        # how to reach me

$ _
```

### `/projects/`

Auto-rendered list of project frontmatter — title, one-line stack, link.

### `/projects/<slug>`

Markdown body, optional embedded demo at the top, links at bottom.

### `/about`

The "research-track systems engineer, not typical new grad" framing from `STRATEGY.md`. Wabtec, UF, OSS commits, what he reads, why. ~400 words. No buzzwords.

### `/oss`

Auto-rendered from a `src/content/oss/*.md` collection. Each entry:
- Repo, PR number, title, state (merged ✅ / closed ⚠️ / open 🟡)
- Stats (LOC added/deleted, files)
- One-sentence "why this PR" reason
- Pulled from `profile/PROJECTS_INDEX.md §H` (the corrected version!)

Current entries: ClickHouse #89826 (MERGED), ScyllaDB #26920 + #27023 (closed). Updated when `pr-work/` lands new merges.

### `/contact`

Email, LinkedIn, GitHub. F-1 OPT + change-of-status note for recruiters who want to know.

## 6. Performance plan

### Budgets (enforced)
- Initial JS bytes per page: ≤ 5 KB (just the terminal handler)
- Initial CSS: ≤ 8 KB (the global stylesheet only)
- Initial HTML: per page, ≤ 15 KB
- Total initial transfer index: ≤ 30 KB
- Project pages: + demo island, total ≤ 80 KB
- LCP < 200ms (enforced); < 150ms on a 4G connection from US east edge is the target

### How we hit them

- No web fonts shipped — use system mono stack with `JetBrains Mono` etc. as preferences
- No client-side framework runtime — Astro islands hydrate only individual components
- SVG demos — render server-side as HTML, minimal JS for interactivity
- HTTP/2 + Brotli on the host (Cloudflare Pages does this by default)
- Inline critical CSS in `<head>`, defer the rest

### Lighthouse CI

GitHub Action that runs Lighthouse on every PR; fails if perf < 95 or accessibility < 95. Badge on GitHub README.

## 7. Composable hosting (the user requirement)

Every deploy target produces the same `site/dist/` directory. Hosting differences live in `DEPLOYMENT.md`.

Order of preference, by ease + signal:
1. **Cloudflare Pages** (primary, since you're targeting Cloudflare anyway — bonus narrative)
2. **Bare-metal Linux + nginx** (maximum control, biggest systems-engineer signal)
3. **VPS (Hetzner / DigitalOcean) + Docker + Caddy** (mid-stack signal)
4. **VM + systemd-managed Caddy** (mainstream, easy)

Storage of the artifact: GitHub Releases (tag-based artifacts), or just rsync from `npm run build` output.

## 8. What we explicitly are not doing (and why)

- **No blog** in v1. Don't ship empty content. Add later if there's something to write.
- **No light mode toggle.** Terminal aesthetic is dark, period. Toggling halves the design budget for no real gain.
- **No dynamic features** beyond the terminal + perf badge + demos. No auth, no DB, no API. Static and fast.
- **No CMS.** Markdown + frontmatter is the source of truth. If/when content volume grows, revisit.
- **No animations beyond the terminal cursor blink** and the demo interactivity. No scroll-triggered fade-ins. Visual quietness is part of the aesthetic.
- **No "powered by" badges.** No "Made with Astro" footer.
- **No service worker / PWA.** Out of scope for v1.

## 9. Inspiration (NOT to copy from)

- [Spectre](https://github.com/louisescher/spectre) — Astro terminal theme (154★, no LICENSE so we don't fork it; cite as inspiration only)
- [terminal.css](https://github.com/Gioni06/terminal.css) — terminal styling reference
- [bestmotherfucking.website](https://bestmotherfucking.website) — minimalism reference
- [drewdevault.com](https://drewdevault.com) — systems-engineer aesthetic reference
- [danluu.com](https://danluu.com) — content-first, no-design aesthetic reference

## 10. Open questions to revisit

- Whether to add a small "now" page (à la `/now` movement) — what he's working on this month. Low-cost, signals iteration.
- Whether to publish his ClickHouse PR walk-through as a single blog post when the pingora PR also merges (a "what shipped" page).
- Whether to add a small `/uses` page listing his tooling (Neovim config, Pop!_OS, etc.) — low effort, high systems-engineer signal.

Defer these until v1 is live for 2 weeks.
