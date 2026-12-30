# Tararua Wx

A public weather dashboard showing real-time and historical conditions from sensor nodes deployed at huts and peaks in the [Tararua Range](https://www.doc.govt.nz/parks-and-recreation/places-to-go/wellington-kapiti/places/tararua-forest-park/), New Zealand.

*Wx: meteorology shorthand for weather.*

Data is collected by [MeshCore](https://github.com/meshcore-dev/MeshCore) sensor nodes, stored by [MeshMonitor](https://github.com/Yeraze/meshmonitor), and published as a fully static site rebuilt every 15–30 minutes.

## What it shows

Each sensor node reports:

- **Temperature** (°C)
- **Humidity** (%)
- **Barometric pressure** (hPa) — useful for spotting incoming weather changes
- **Wind speed** (km/h)

The dashboard displays current conditions alongside trend charts and historical readings, giving trampers a picture of what's actually happening on the range — not just at lowland weather stations.

## Goals

- Provide localised, ground-truth weather data for the Tararua Range
- Keep the site fast, low-bandwidth, and readable on a mobile in the field
- Remain simple: observed data only, no forecasting, no accounts, no external APIs
- Designed to grow as more nodes are added to the mesh

## Architecture overview

```
MeshCore nodes (huts/peaks)
        │  LoRa mesh
        ▼
  MeshMonitor (home)
        │  REST API (local network, build time)
        ▼
  Astro build (cron, every 15–30 min)
        │  static HTML/JSON
        ▼
  Public static site
  (home server / GitHub Pages / Cloudflare Pages)
```

See [`docs/architecture.md`](docs/architecture.md) for full details.

## Local development

```bash
cp .env.example .env
npm install
npm run dev      # http://localhost:4321
npm run build    # static output in dist/ (uses fixtures unless MESHMONITOR_* are set)
```

To use real readings, set `MESHMONITOR_URL` and `MESHMONITOR_TOKEN` in `.env` before building. Run the tests with `node --test src/lib/`.

## Offline + PWA behavior

This site is a static build that embeds weather readings into HTML at build time. It includes:

- **Stale-while-revalidate navigation caching**: repeat visits can load instantly from cache while the service worker fetches a newer deployed build in the background.
- **Static asset caching**: Astro build assets (e.g. `/_astro/*`), icons, and the web app manifest are cached for faster repeat loads.
- **Installable metadata**: a `manifest.webmanifest` is provided so supported browsers can install the site.

Notes:
- If you deploy a new build, users may briefly see cached pages first; a refresh or the next navigation should use the updated version once it has been fetched.
- This does not make readings “live” beyond the rebuild cadence; it only improves performance and resilience for repeat visits.

## Tech stack

| Layer | Technology |
|---|---|
| Sensor mesh | MeshCore (LoRa) |
| Data ingestion | MeshMonitor |
| Site framework | [Astro](https://astro.build) |
| Data at build time | MeshMonitor REST API |
| Hosting | Home server or static CDN (GitHub Pages / Cloudflare Pages) |

## Docs

- [Architecture](docs/architecture.md) — data flow, design decisions, component overview
- [Data sources](docs/data-sources.md) — beacon format, MeshMonitor API, node mapping
- [Deployment](docs/deployment.md) — build process, cron setup, hosting options

## Node locations

Nodes are deployed at specific huts and peaks in the Tararua Range. The site is designed to accommodate a growing number of locations as the mesh expands.

## Licence

MIT
