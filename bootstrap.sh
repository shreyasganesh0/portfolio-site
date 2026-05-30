#!/usr/bin/env bash
# bootstrap.sh — create site/ as a fresh Astro project and overlay our scaffolding files.
#
# Idempotent: re-running re-overlays the scaffolding but doesn't re-create site/.
#
# Usage:
#   ./bootstrap.sh                    # create + overlay + install
#   ./bootstrap.sh --overlay-only     # skip create + install; just copy scaffolding files
#   ./bootstrap.sh --clean            # rm -rf site/ and start over

set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
SITE="$HERE/site"
SCAFFOLD="$HERE/scaffolding"

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "missing required tool: $1" >&2
    return 1
  }
}

if [ "${1:-}" = "--clean" ]; then
  echo "==> Removing $SITE"
  rm -rf "$SITE"
  shift || true
fi

OVERLAY_ONLY=0
if [ "${1:-}" = "--overlay-only" ]; then
  OVERLAY_ONLY=1
fi

if [ ! -d "$SITE" ] && [ "$OVERLAY_ONLY" -eq 0 ]; then
  need node || exit 1
  need npm || exit 1

  # Astro 6 / create-astro require Node 22+. Fail loudly instead of with a cryptic
  # "Node.js is out-of-date" from create-astro. `nvm use` reads .nvmrc (== 22).
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  if [ "$NODE_MAJOR" -lt 22 ]; then
    echo "Node $(node --version) detected; Astro 6 needs Node 22+." >&2
    echo "  Run:  nvm install 22 && nvm use 22   (a .nvmrc pinning 22 is in this dir)" >&2
    exit 1
  fi

  echo "==> Creating fresh Astro project at $SITE"
  cd "$HERE"
  # Use npm create with --yes to skip prompts; minimal template, TS yes, no integrations.
  npm create astro@latest site -- \
    --template minimal \
    --typescript strict \
    --no-git \
    --skip-houston \
    --no-install \
    --yes

  cd "$SITE"
  echo "==> Adding integrations"
  # mdx for markdown components, sitemap for SEO.
  # (@astrojs/cloudflare is only needed if you later switch to SSR — see astro.config.mjs.)
  npm install --save-dev \
    @astrojs/mdx \
    @astrojs/sitemap

elif [ ! -d "$SITE" ]; then
  echo "site/ does not exist; cannot --overlay-only. Drop --overlay-only and re-run." >&2
  exit 1
fi

echo "==> Overlaying scaffolding/ onto site/"
# Additive overlay: copy everything in scaffolding/ on top of site/. Files that exist in
# both are overwritten by the scaffolding version (scaffolding wins); files only in site/
# (e.g. the template's package.json, tsconfig.json) are left untouched. This is NOT a
# pristine reset — use --clean for that.
rsync -av "$SCAFFOLD/" "$SITE/"

if [ "$OVERLAY_ONLY" -eq 0 ]; then
  echo "==> Installing deps (npm install)"
  cd "$SITE"
  npm install
fi

cat <<EOF

==============================================
Bootstrap complete.

Next steps:
  cd site
  npm run dev          # serve on http://localhost:4321
  npm run build        # build to site/dist/
  npm run preview      # preview the production build locally

Deploy: see DEPLOYMENT.md in the parent dir (Cloudflare Pages is the default).

If you modify scaffolding/ later, re-run:
  ./bootstrap.sh --overlay-only

To start over from a fresh template:
  ./bootstrap.sh --clean
==============================================
EOF
