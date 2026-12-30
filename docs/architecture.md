# Architecture

## Overview

Tararua Wx is a **build-time static site**. There is no live backend serving the public site — all data is fetched from MeshMonitor at build time, embedded into the generated HTML and JSON, and the result is served as plain static files.

This keeps the public surface area minimal (no API to attack, no database, no secrets in production) and makes the site extremely fast and low-bandwidth.

```
┌─────────────────────────────────────────────────────┐
│                  Tararua Range                       │
│                                                      │
│  [Node: Hut A]  [Node: Peak B]  [Node: Hut C] ...   │
│       │               │               │              │
│       └───────────────┴───────────────┘              │
│                    LoRa mesh                         │
└──────────────────────┬──────────────────────────────┘
                       │
                 [MeshMonitor]
                 (home network)
                       │ REST API
                       │ (build time only, local)
                       ▼
              [Astro build process]
              (cron, every 15–30 min)
                       │ static output
                       ▼
              [Public static site]
              (home server / CDN)
```

## Key design decisions

### Data is pulled at build time, not at request time

The Astro site fetches data from MeshMonitor's REST API **during the build**, not when a visitor loads the page. This means:

- MeshMonitor never needs to be exposed to the public internet
- The public site is plain static files with no runtime dependencies
- If MeshMonitor or the home server is temporarily offline, the last successful build remains live

A cron job on the home server triggers a rebuild every 15–30 minutes, keeping the published data reasonably fresh for trip planning.

### MeshMonitor as the data store

The Astro build queries MeshMonitor directly. MeshMonitor already receives the MeshCore messages, stores them, and provides a REST API for reading them back. This avoids reinventing data storage and keeps the project lightweight.

### Designed to grow

The node configuration is data-driven rather than hardcoded. Adding a node to `src/nodes.config.ts` surfaces a new location card on the dashboard without template changes.

### Low-bandwidth and mobile-first

The Tararua Range is in a remote area. Users checking the dashboard may be on slow rural connections before a trip, or even on minimal mobile data. Design priorities:

- Minimal JavaScript — prefer HTML-first rendering
- No large image assets (or lazy-loaded and well-compressed)
- Charts rendered efficiently (SVG or canvas-based, not heavy libraries)
- Fast initial paint; historical data can load progressively if needed

## Components

### MeshCore mesh

Sensor nodes run MeshCore-based firmware and send short text beacons on a private channel. Other nodes relay them over LoRa to the home base.

### MeshMonitor

MeshMonitor connects to a MeshCore radio at home and stores every channel message with its arrival time.

### Astro build

The Astro site uses build-time data fetching (`getStaticProps`-style) to:

1. Fetch the last year of messages on the beacon channel, once per build
2. Parse the beacons and group them by node
3. Generate static pages with the current reading, 24-hour trends and daily history

The build is triggered by a cron job. On completion, the output is either served in-place (nginx) or pushed to a CDN (GitHub Pages / Cloudflare Pages).

### Static hosting

The built site is self-contained static files. Hosting options:

- **Home server** — served directly by nginx or Caddy; simplest if the server has a public IP or is behind a reverse proxy / tunnel
- **GitHub Pages** — build pushes output to a `gh-pages` branch
- **Cloudflare Pages** — build pushes to a connected repository or uses Cloudflare's Direct Upload API

## Data flow for a single sensor reading

```
MeshCore node samples sensors
        │
        ▼
Beacon sent over LoRa mesh on the private channel
  e.g. tararuawx-476c8d: seq=1271 T=11.1 H=86 P=866 UV=0.0 V=4.04
        │
        ▼
MeshMonitor receives and stores the message
        │
        ▼ (at build time, every 15–30 min)
Astro fetches /api/v1/sources/<source>/messages
        │
        ▼
Static HTML generated and published
```
