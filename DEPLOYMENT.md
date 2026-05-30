# portfolio-site — Deployment Guide

The Astro build produces `site/dist/` — pure static HTML/CSS/JS. Every deploy target consumes that directory; only the delivery mechanism differs.

```bash
cd site
npm install
npm run build      # populates site/dist/
```

Pick a target below.

---

## Target 1 — Cloudflare Pages (primary, recommended)

### Why it's the default
- Free tier covers a personal portfolio comfortably
- Native HTTP/3 + Brotli + global CDN — perf budget hits without effort
- Direct fit with your Cloudflare target-company narrative; the site itself becomes evidence you understand their platform
- Zero infrastructure to maintain
- Native preview deployments per PR

### Setup (one-time)

```bash
# Install wrangler if you haven't
npm install -g wrangler

# Login (browser opens)
wrangler login

# Initialize a Pages project for this directory
cd site
wrangler pages project create shreyas-portfolio --production-branch=main
```

### Deploy
```bash
cd site
npm run build
wrangler pages deploy dist --project-name=shreyas-portfolio
```

Output: `https://shreyas-portfolio.pages.dev` immediately. Custom domain wired in the Cloudflare dashboard or via:
```bash
wrangler pages domain add shreyas-portfolio yourname.dev
```

### CI/CD (recommended)
Connect the GitHub repo via the Cloudflare dashboard; every push to `main` builds + deploys. Per-PR preview URLs appear automatically.

Configure build:
- **Build command**: `npm run build`
- **Build output directory**: `dist`
- **Root directory**: `site`
- **Environment variables**: `NODE_VERSION=22` (Astro 6 / create-astro require Node 22+)

### Custom domain + SSL
Cloudflare provides automatic SSL via Universal SSL. Add the domain in the dashboard:
**Workers & Pages → your project → Custom domains → Set up a custom domain**

If you already host DNS at Cloudflare: zero-config. If not, point the apex/subdomain to the Pages target via a CNAME.

---

## Target 2 — Bare-metal Linux box with nginx (max-control)

### When to pick this
- You want full systems-level control (storage, TLS, caching headers, logs)
- The site is hosted on your own hardware (a home server, a colo box, etc.)
- Strongest "I run my own infra" signal

### Prerequisites
- A Linux server you control (Debian/Ubuntu/Pop!_OS shown; Fedora/Arch similar)
- DNS pointing at the server's IPv4 (and IPv6 if available)
- Ports 80 + 443 open

### One-time setup

```bash
# On the server
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx

# Create webroot
sudo mkdir -p /var/www/shreyas-portfolio
sudo chown -R $USER:www-data /var/www/shreyas-portfolio
sudo chmod -R 755 /var/www/shreyas-portfolio

# Create nginx site config
sudo tee /etc/nginx/sites-available/shreyas-portfolio.conf >/dev/null <<'EOF'
server {
    listen 80;
    listen [::]:80;
    server_name yourname.dev www.yourname.dev;

    root /var/www/shreyas-portfolio;
    index index.html;

    # Brotli (or fall back to gzip) — requires nginx with the brotli module
    # gzip is built-in:
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml text/plain;
    gzip_min_length 1024;
    gzip_vary on;

    # Cache-control for hashed assets
    location ~* \.(js|css|svg|woff2)$ {
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
    # No cache on HTML so updates appear immediately
    location ~* \.html$ {
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # Security headers
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;

    # SPA fallback: route unknown URLs to /404.html (or /index.html for client-routed apps)
    error_page 404 /404.html;

    location / {
        try_files $uri $uri/ =404;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/shreyas-portfolio.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# SSL via Let's Encrypt — certbot will add the 443 server block + auto-renew cron
sudo certbot --nginx -d yourname.dev -d www.yourname.dev
```

### Deploy (per release)
```bash
# On your laptop
cd site
npm run build
rsync -avz --delete dist/ user@yourname.dev:/var/www/shreyas-portfolio/
```

For HTTP/2 (built-in) or HTTP/3 (requires nginx 1.25+ with the `quic` module), update the `listen` directives:
```nginx
listen 443 ssl http2;
listen [::]:443 ssl http2;
# add for h3:
listen 443 quic reuseport;
listen [::]:443 quic reuseport;
add_header Alt-Svc 'h3=":443"; ma=86400';
```

---

## Target 3 — VPS + Docker + Caddy (middle ground)

### When to pick this
- You don't want to set up nginx manually but still want full server control
- You want HTTPS to "just work" without certbot
- You like reproducible deploys via container images

### Prerequisites
- A VPS (Hetzner CX22, DigitalOcean Basic, Vultr, etc.) — ~$5/mo
- Docker + docker-compose installed
- DNS pointing at the VPS

### Files

In `site/`, add `Dockerfile`:

```Dockerfile
# Stage 1: build
FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* pnpm-lock.yaml* ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: serve via Caddy (automatic HTTPS, HTTP/3, brotli)
FROM caddy:2-alpine
COPY --from=builder /app/dist /usr/share/caddy
COPY Caddyfile /etc/caddy/Caddyfile
EXPOSE 80 443 443/udp
```

In `site/`, add `Caddyfile`:

```caddyfile
yourname.dev, www.yourname.dev {
    root * /usr/share/caddy
    file_server
    encode zstd br gzip

    # Cache hashed assets aggressively
    @assets {
        path *.js *.css *.svg *.woff2
    }
    header @assets Cache-Control "public, max-age=31536000, immutable"

    # No cache on HTML
    @html {
        path *.html
    }
    header @html Cache-Control "no-cache, must-revalidate"

    # Security headers
    header {
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
        Permissions-Policy "geolocation=(), microphone=(), camera=()"
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    }
}
```

In `site/`, add `docker-compose.yml`:

```yaml
services:
  portfolio:
    build: .
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
      - "443:443/udp"   # HTTP/3
    volumes:
      - caddy_data:/data
      - caddy_config:/config

volumes:
  caddy_data:
  caddy_config:
```

### Deploy

```bash
# On the VPS
git clone https://github.com/shreyasganesh0/portfolio-site.git
cd portfolio-site/site
docker compose up -d --build
```

Caddy auto-provisions Let's Encrypt certs on first start. Subsequent deploys:

```bash
git pull && docker compose up -d --build
```

For zero-downtime deploys, run a second container on a different port and swap in nginx-on-the-host as the actual public endpoint. But for a portfolio site, a 5-second outage per deploy is fine.

---

## Target 4 — Cloud VM (AWS / GCP / Hetzner Cloud) with systemd-managed Caddy

### When to pick this
- You want to demo cloud-VM provisioning explicitly (Terraform / pulumi)
- You're already paying for a VM for other reasons
- Same shape as Target 3 but without Docker

### Setup

On the VM:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy

sudo mkdir -p /var/www/shreyas-portfolio
sudo chown $USER:caddy /var/www/shreyas-portfolio

# Use the same Caddyfile from Target 3, but rooted at /var/www/shreyas-portfolio
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
yourname.dev, www.yourname.dev {
    root * /var/www/shreyas-portfolio
    file_server
    encode zstd br gzip
    # ...same as Caddyfile in Target 3
}
EOF

sudo systemctl reload caddy
```

### Deploy

```bash
cd site
npm run build
rsync -avz --delete dist/ user@your-vm:/var/www/shreyas-portfolio/
```

If you want to fully Terraform this: see `architects-gauntlet-terraform/` for the pattern. The VM bring-up, DNS A-record, and security group rules can all be IaC. Worth doing once you've used the VM long enough to want reproducibility.

---

## Choosing between the four

|  | Cloudflare Pages | Bare-metal + nginx | VPS + Docker + Caddy | VM + systemd Caddy |
|---|---|---|---|---|
| Setup time | 10 min | 1-2 hrs | 30 min | 30 min |
| Cost / month | Free | Hardware + power | $5-10 | $5-15 |
| Maintenance | None | Patches, certbot renewal, hardware | OS + Docker updates | OS + Caddy updates |
| Outage signal | "they manage it" | "I run my own infra" | "I containerize" | "I run a Linux server" |
| Best fit | Cloudflare-target narrative | Systems-engineer narrative | DevOps range | Mid-range cloud signal |
| Recommended for v1 | ✅ | | | |
| Worth showing later | | If you have hardware | If demoing devops range | If demoing IaC |

**My recommendation**: deploy to Cloudflare Pages first (primary URL). Once it's live and stable, mirror to bare-metal nginx as a secondary endpoint (`alt.yourname.dev` or just `yourname.dev` with Cloudflare-Pages-as-fallback). The Cloudflare Pages site is the public front; the bare-metal site is the proof-of-concept you can demo in interviews. Both deploy from the same `dist/`.

---

## Lighthouse CI (across all targets)

Once a target is live, add this GitHub Action to enforce the perf budget:

```yaml
# .github/workflows/lighthouse.yml
name: Lighthouse CI
on: [pull_request]
jobs:
  lighthouse:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
        working-directory: site
      - run: npm run build
        working-directory: site
      - uses: treosh/lighthouse-ci-action@v11
        with:
          urls: |
            http://localhost:4321/
            http://localhost:4321/projects/lockfree-queue
            http://localhost:4321/about
          uploadArtifacts: true
          temporaryPublicStorage: true
          configPath: ./.lighthouserc.json
```

`.lighthouserc.json`:
```json
{
  "ci": {
    "collect": { "staticDistDir": "./site/dist" },
    "assert": {
      "preset": "lighthouse:no-pwa",
      "assertions": {
        "categories:performance":   ["error", { "minScore": 0.95 }],
        "categories:accessibility": ["error", { "minScore": 0.95 }],
        "categories:best-practices":["error", { "minScore": 0.95 }],
        "categories:seo":           ["error", { "minScore": 0.95 }]
      }
    }
  }
}
```

Fails the PR if any category drops below 95. Badge from the action output in the README.
