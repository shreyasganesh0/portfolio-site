# portfolio-site — Claude Code orientation (fresh-instance briefing)

You are a fresh Claude Code instance picking up portfolio-site work. Read this, then `DESIGN.md`, then act.

## What this directory is

A personal portfolio site for **Shreyas Ganesh** (F-1 international student, MS ECE UF May 2026, systems/infra SWE target). Aesthetic: terminal/hacker, dark, mono. Stack: Astro 6 + TypeScript + hand-rolled CSS (no Tailwind — the terminal theme is a single `global.css`). Requires **Node 22+** (create-astro/Astro 6 refuse Node 20). Primary deploy: Cloudflare Pages.

## Sibling workstreams (for context)

`portfolio-site/` is one of five sibling workstreams under `/home/shreyasganesh/projects/job-automation/`:

- `profile/` — RAG knowledge base of his verified projects, skills, market research, strategy
- `resume-generator/` — YAML → 3 LaTeX resume variants (PDF + .docx)
- `pr-work/` — OSS PR workspaces (pingora #721, turso #2576, cockroach)
- `apply-bot/` — Application productivity tool (design only, not built)
- `portfolio-site/` — **this**: terminal-aesthetic portfolio site

The single source of truth for what projects, skills, and OSS PRs to display is `/home/shreyasganesh/projects/job-automation/profile/PROJECTS_INDEX.md` + `profile/VERIFIED_CLAIMS.md`. **Always pull display content from there**, not from the master resume which has uncorrected errors (ScyllaDB #13254 wrong, ClickHouse "filter optimization" wrong — see `profile/VERIFIED_CLAIMS.md`).

## State as of 2026-05-29

**Bootstrapped and building green** (Astro 6.4.2, Node 22). `./site/` exists and `npm run build` produces 14 pages in `site/dist/`; every page is 4–7 KB gzipped (well under budget). `site/` is generated — edit `scaffolding/` (the source of truth) and re-run `./bootstrap.sh --overlay-only`, never edit `site/` by hand. Not yet deployed. What exists:
- `CLAUDE.md` (this file)
- `DESIGN.md` — aesthetic + architecture + system-skill rationale + design decisions
- `DEPLOYMENT.md` — 4 deploy targets with full guides
- `bootstrap.sh` — script that runs `npm create astro@latest` + customizations
- `scaffolding/` — drop-in source files (components, layouts, content, demos) that the bootstrap script copies into the Astro project after creation

`bootstrap.sh` has been run once; `site/` is present and builds. Re-running with `--overlay-only` re-syncs `scaffolding/` onto `site/`; `--clean` rebuilds from a fresh template.

## How to use this when working here

### If user says "build the site" / "scaffold it" / "let's do this":

1. Read `DESIGN.md` end-to-end to internalize the aesthetic + system-skill choices. The terminal aesthetic + per-project demos + perf-budget overlay are load-bearing — don't water them down.
2. Run `./bootstrap.sh` to scaffold the Astro project at `./site/`. (Requires `npm`/`pnpm` installed.)
3. The bootstrap copies files from `scaffolding/src/**` into `site/src/**` and `scaffolding/public/**` into `site/public/**`.
4. `cd site && npm install && npm run dev` — verify localhost:4321 renders.
5. Smoke test: terminal navigation works, perf budget badge is visible, each project demo loads.
6. Once verified, commit to git as the v1 baseline.

### If user says "deploy this":

1. Verify the build is clean: `cd site && npm run build`. Output lands in `site/dist/`.
2. Pick a deploy target from `DEPLOYMENT.md` (default is Cloudflare Pages).
3. Follow that section's commands step-by-step.

### If user says "add a project / change a project":

1. Add or edit a markdown file in `scaffolding/src/content/projects/<slug>.md` (the source of truth), then re-overlay. Schema is defined in `scaffolding/src/content.config.ts`.
2. If the project warrants a custom demo, add a component in `scaffolding/src/components/demos/<Demo>.astro` (or `.tsx` if it needs reactivity).
3. Add a key for it to the `demo` enum in `content.config.ts`, set `demo:` in the project's frontmatter, and wire the conditional render in `pages/projects/[slug].astro`.
4. Reverify perf budget on the page: project pages should weigh < 80KB transferred.

## Hard rules (durable preferences)

From `~/.claude/projects/.../memory/user_collaboration_style.md`:

1. **Every line must be defensible.** Shreyas writes the load-bearing logic. You draft components, layout, content rendering, but he reviews and is the author of record.
2. **No tracking, no third-party analytics, no SDK injections.** This is a systems engineer's site; the page weight + minimal-JS claim must hold. If you add an external service, ask first.
3. **Performance budget is a feature, not a constraint to evade.** Index page total transfer < 30KB. About/contact < 20KB. Project pages < 80KB. LCP < 200ms on a fast connection. (These match DESIGN §3.1 and are wired into the `budgetKB`/`budgetLcpMs` props on the `Terminal` layout — the perf badge enforces them live.) If a component pushes past, refactor.
4. **Content comes from `profile/`, not from invention.** If a stat or claim doesn't exist there, don't put it on the site. Especially: do NOT regress to the master-resume claims that have known errors (see `profile/VERIFIED_CLAIMS.md`).

## What the demos must look like

Per project, one small "real" demo (described fully in `DESIGN.md` §4):

- **lockfree-queue** — SVG-animated MPMC ring buffer with producer/consumer pointers + per-slot sequence numbers. ~10KB of JS, runs in browser.
- **rl-fuzzer** — SVG line chart of coverage growth across model variants vs vanilla AFL++ baseline. Numbers from `profile/raw-notes/rl-fuzzer.md`.
- **llm-fuzzing** — SVG bar chart of real cost-audit ($86.25 Anthropic + $13.83 LiteLLM = $100.09 over 14,161 cached calls). Numbers from his README.
- **cf_ai_chatbot** — iframe embed of his live deployment if reachable; fallback to static screenshot + link.
- **sqlite-clone-zig** — Optional: simple animated B-tree walk showing page-type discrimination (interior 0x05 vs leaf 0x0D).
- **architects-gauntlet-terraform** / **project-metis** / etc. — Card-only (no demo); the depth lives in the README.

## When you finish work here (coordination contract)

Follow the protocol in `../COORDINATION.md` §4. portfolio-site emits and consumes these events:

**Emits** (write to `../events/YYYY-MM-DD-<slug>.md`):
- `project_added` / `project_updated` — when a new project content file lands in `scaffolding/src/content/projects/`.
- `site_deployed` — after each Cloudflare Pages deploy. Include Lighthouse scores in frontmatter.
- `workstream_scaffolded` — meta event when this dir's structure changes meaningfully.

**Consumes** (read from `../events/`):
- `pr_merged` — the event's body has a "Portfolio entry" block ready to drop into `scaffolding/src/content/oss/<repo>-<pr>.md`. Then re-bootstrap or copy the file into `site/`, rebuild, redeploy. Write a `site_deployed` event when done.
- `profile_audit` — corrected claims propagate here. Re-read affected `scaffolding/src/content/projects/*.md` files and apply corrections.
- `resume_rebuilt` — if a project's stack description or LOC count changed in `resume-generator/data/profile.yaml`, mirror the change in the corresponding `scaffolding/src/content/projects/<slug>.md`.

**Read-side discipline**: never invent project stats or PR details. Source everything from `profile/PROJECTS_INDEX.md` + `profile/VERIFIED_CLAIMS.md`. If a stat needs to appear on the site that isn't in profile/, write a `profile_audit_needed` event first; don't ship the stat speculatively.

**Downstream agents that care about portfolio-site output**:
- `apply-bot/` (when built) — uses `site_deployed` URL as the canonical link in cover letters
- `outreach/` — outreach hook material can reference the deployed site
- No other workstream consumes portfolio-site events; it's a leaf in the agent graph.
