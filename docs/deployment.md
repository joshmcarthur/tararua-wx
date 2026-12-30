# Deployment

## Build process

The site is built with Astro in static output mode. The build fetches current and historical data from MeshMonitor on the local network, generates static HTML and embeds the data, then produces a `dist/` directory of plain static files.

```bash
# Install dependencies
npm install

# Build (uses sample data unless MESHMONITOR_URL and MESHMONITOR_TOKEN are set)
npm run build
```

The `dist/` directory is self-contained and can be served by any static file host.

## Environment variables

The build requires access to MeshMonitor. Set these on the machine running the build:

```
MESHMONITOR_URL=http://meshmonitor.local:8080
MESHMONITOR_TOKEN=<api-token>
# Optional
MESHMONITOR_SOURCE=default   # source ID from GET /api/v1/sources
MESHMONITOR_CHANNEL=1        # channel number that carries the beacons
```

Create the API token in MeshMonitor. Its user needs read access to the source and the beacon channel.

These variables are only needed at build time. They are never included in the built output.

## Scheduled rebuilds (cron)

A cron job on the home server triggers a rebuild every 15–30 minutes to keep the published data fresh.

Example crontab entry (rebuild every 20 minutes):

```cron
*/20 * * * * cd /path/to/tararua-weather && npm run build >> /var/log/tararua-weather-build.log 2>&1
```

If deploying to GitHub Pages or Cloudflare Pages, the cron job should also push the built output after a successful build (see options below).

## Hosting options

### Option A — Home server (nginx / Caddy)

Serve the `dist/` directory directly. The cron job rebuilds in place; nginx serves whatever is currently in `dist/`.

**nginx example:**

```nginx
server {
    listen 80;
    server_name weather.yourdomain.nz;

    root /path/to/tararua-weather/dist;
    index index.html;

    location / {
        try_files $uri $uri/ $uri.html =404;
    }
}
```

**Pros:** Simplest setup, no external dependencies, works on a private network behind a reverse proxy or Cloudflare tunnel.

**Cons:** Requires the home server to be publicly reachable (or tunnelled).

---

### Option B — GitHub Pages

After each build, push `dist/` to a `gh-pages` branch. GitHub Pages serves it automatically.

Add to the cron script:

```bash
#!/usr/bin/env bash
set -e
cd /path/to/tararua-weather
npm run build
cd dist
git init
git add -A
git commit -m "Build $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push --force git@github.com:joshmcarthur/tarawx.git HEAD:gh-pages
```

Configure GitHub Pages in the repository settings to serve from the `gh-pages` branch.

**Pros:** Free, globally distributed via GitHub's CDN, no server exposure required.

**Cons:** Commit history accumulates (use `--force` to replace rather than append). Requires SSH key or deploy key on the build machine.

---

### Option C — Cloudflare Pages (Direct Upload)

Use the [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) via `wrangler` to push the `dist/` directory after each build.

```bash
npx wrangler pages deploy dist/ --project-name tarawx
```

Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to the build machine environment.

**Pros:** Free tier is generous, Cloudflare's CDN is fast globally, no git history bloat.

**Cons:** Additional dependency on Cloudflare; requires a Cloudflare account.

---

## Build failure handling

If the build fails (e.g. MeshMonitor is temporarily unreachable, or a live node has no readings), the previously published build remains live. The cron job should log failures so they can be noticed:

```bash
#!/usr/bin/env bash
set -e
cd /path/to/tararua-weather
if ! npm run build; then
  echo "[$(date)] Build failed" >> /var/log/tararua-weather-build.log
  exit 1
fi
# ... deploy step ...
```

Consider adding a simple alerting mechanism (e.g. email) if builds fail repeatedly.

## Development

For local development without MeshMonitor, leave `MESHMONITOR_URL` and `MESHMONITOR_TOKEN` unset. The site then uses sample data.

```bash
npm run dev       # Astro dev server (hot reload, no cron needed)
npm run build     # Production static build
npm run preview   # Preview the built output locally
```
