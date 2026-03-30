# Tararua Wx

A public weather dashboard showing real-time and historical conditions from sensor nodes deployed at huts and peaks in the [Tararua Range](https://www.doc.govt.nz/parks-and-recreation/places-to-go/wellington-kapiti/places/tararua-forest-park/), New Zealand.

*Wx: meteorology shorthand for weather.*

Data is collected by [Meshtastic](https://meshtastic.org/) hardware running environmental sensor modules, relayed via MQTT to Home Assistant, and published as a fully static site rebuilt every 15–30 minutes.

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
Meshtastic nodes (huts/peaks)
        │  LoRa mesh
        ▼
  Gateway node (home)
        │  MQTT
        ▼
  Home Assistant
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
npm run build    # static output in dist/ (uses fixtures unless HASS_* are set)
```

With real Home Assistant, set `HASS_URL`, `HASS_TOKEN`, and `USE_FIXTURES=false` in `.env` before building.

## Tech stack

| Layer | Technology |
|---|---|
| Sensor mesh | Meshtastic (LoRa) |
| Data ingestion | MQTT → Home Assistant |
| Site framework | [Astro](https://astro.build) |
| Data at build time | Home Assistant REST API |
| Hosting | Home server or static CDN (GitHub Pages / Cloudflare Pages) |

## Docs

- [Architecture](docs/architecture.md) — data flow, design decisions, component overview
- [Data sources](docs/data-sources.md) — Meshtastic setup, MQTT, Home Assistant entities
- [Deployment](docs/deployment.md) — build process, cron setup, hosting options

## Node locations

Nodes are deployed at specific huts and peaks in the Tararua Range. The site is designed to accommodate a growing number of locations as the mesh expands.

## Licence

MIT
