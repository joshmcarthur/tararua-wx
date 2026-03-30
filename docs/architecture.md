# Architecture

## Overview

Tararua Wx is a **build-time static site**. There is no live backend serving the public site — all data is fetched from Home Assistant at build time, embedded into the generated HTML and JSON, and the result is served as plain static files.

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
                  [Gateway node]
                  (home network)
                       │ MQTT
                       ▼
              [Home Assistant]
              (local network)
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

The Astro site fetches data from Home Assistant's REST API **during the build**, not when a visitor loads the page. This means:

- Home Assistant never needs to be exposed to the public internet
- The public site is plain static files with no runtime dependencies
- If Home Assistant or the home server is temporarily offline, the last successful build remains live

A cron job on the home server triggers a rebuild every 15–30 minutes, keeping the published data reasonably fresh for trip planning.

### Home Assistant as the data hub

Rather than subscribing directly to MQTT, the Astro build queries Home Assistant's REST API. Home Assistant already handles:

- Receiving Meshtastic telemetry via MQTT
- Storing historical state for all sensor entities
- Providing a well-documented, stable API for current state and history

This avoids reinventing data storage and keeps the project lightweight.

### Designed to grow

The node configuration is data-driven rather than hardcoded. Adding a new Meshtastic node and its corresponding Home Assistant entities should automatically surface a new location card on the dashboard without requiring template changes.

### Low-bandwidth and mobile-first

The Tararua Range is in a remote area. Users checking the dashboard may be on slow rural connections before a trip, or even on minimal mobile data. Design priorities:

- Minimal JavaScript — prefer HTML-first rendering
- No large image assets (or lazy-loaded and well-compressed)
- Charts rendered efficiently (SVG or canvas-based, not heavy libraries)
- Fast initial paint; historical data can load progressively if needed

## Components

### Meshtastic mesh

Sensor nodes run Meshtastic firmware with environmental telemetry modules attached (BME280 or similar for temperature, humidity, pressure; anemometer for wind speed). Nodes relay telemetry over LoRa to a gateway at the home base.

### MQTT broker

The gateway node publishes Meshtastic telemetry to an MQTT broker on the home network. Home Assistant subscribes to these topics.

### Home Assistant

Meshtastic MQTT topics are mapped to Home Assistant sensor entities. Home Assistant stores the full state history, which is available via its REST API (`/api/history/period/...`).

### Astro build

The Astro site uses build-time data fetching (`getStaticProps`-style) to:

1. Query current state for all node sensor entities
2. Query the last 24–48 hours of history for trend charts
3. Generate static pages and embed data as JSON

The build is triggered by a cron job. On completion, the output is either served in-place (nginx) or pushed to a CDN (GitHub Pages / Cloudflare Pages).

### Static hosting

The built site is self-contained static files. Hosting options:

- **Home server** — served directly by nginx or Caddy; simplest if the server has a public IP or is behind a reverse proxy / tunnel
- **GitHub Pages** — build pushes output to a `gh-pages` branch
- **Cloudflare Pages** — build pushes to a connected repository or uses Cloudflare's Direct Upload API

## Data flow for a single sensor reading

```
Meshtastic node samples sensor
        │
        ▼
Telemetry packet sent over LoRa mesh
        │
        ▼
Gateway node receives and publishes to MQTT topic
  e.g. msh/NZ/2/e/telemetry/!<node-id>
        │
        ▼
Home Assistant MQTT integration receives message
  → updates sensor entity state
  → appends to HA state history
        │
        ▼ (at build time, every 15–30 min)
Astro fetches /api/states/<entity_id>      ← current reading
Astro fetches /api/history/period/<start>  ← trend data
        │
        ▼
Static HTML/JSON generated and published
```
