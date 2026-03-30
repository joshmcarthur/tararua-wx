# Data Sources

All weather data displayed on the dashboard comes exclusively from sensor nodes owned and operated by this project. No external weather APIs (MetService, OpenWeatherMap, etc.) are used.

## Meshtastic sensor nodes

Each field node runs [Meshtastic](https://meshtastic.org/) firmware on a compatible LoRa device (e.g. Heltec, LilyGO T-Beam, RAK WisBlock) with an environmental sensor module attached.

### Sensor measurements

| Measurement | Unit | Typical module |
|---|---|---|
| Temperature | °C | BME280 / BME680 |
| Humidity | % relative humidity | BME280 / BME680 |
| Barometric pressure | hPa | BME280 / BME680 |
| Wind speed | km/h | Anemometer (analog or pulse) |

Wind direction is not currently captured.

### Telemetry format

Meshtastic environmental telemetry is published to MQTT using the Meshtastic protobuf format, decoded to JSON. The relevant topic pattern is:

```
msh/NZ/2/json/telemetry/!<node-id>
```

The payload includes a `telemetry` object with an `environmentMetrics` field:

```json
{
  "from": 123456789,
  "type": "telemetry",
  "payload": {
    "telemetry": {
      "environmentMetrics": {
        "temperature": 8.5,
        "relativeHumidity": 92.0,
        "barometricPressure": 987.3,
        "windSpeed": 24.1
      }
    }
  }
}
```

### Node locations

Nodes are deployed at specific huts and peaks in the Tararua Range. The mesh is designed to grow; node configuration is managed centrally (see [architecture](architecture.md)).

Each node has:
- A Meshtastic node ID (`!<hex>`)
- A human-readable location name (e.g. "Kime Hut", "Dress Circle")
- Approximate elevation and coordinates (for display purposes)

## MQTT broker

The Meshtastic gateway node (connected to the home network) publishes telemetry to a local MQTT broker. Home Assistant subscribes to these topics.

The MQTT broker runs on the home network and is not exposed publicly.

## Home Assistant

Home Assistant receives Meshtastic telemetry via its [MQTT integration](https://www.home-assistant.io/integrations/mqtt/) and maps each sensor reading to a HA entity.

### Entity naming convention

Sensor entities follow the pattern:

```
sensor.meshtastic_<node-id>_<measurement>
```

Examples:

```
sensor.meshtastic_kime_hut_temperature
sensor.meshtastic_kime_hut_humidity
sensor.meshtastic_kime_hut_pressure
sensor.meshtastic_kime_hut_wind_speed
```

### Home Assistant REST API

The Astro build fetches data from two HA API endpoints at build time:

#### Current state

```
GET /api/states/<entity_id>
Authorization: Bearer <long-lived-access-token>
```

Returns the current state value and last-updated timestamp.

#### Historical data (for trend charts)

```
GET /api/history/period/<ISO8601_start>?filter_entity_id=<entity_id>&end_time=<ISO8601_end>
Authorization: Bearer <long-lived-access-token>
```

Returns an array of state changes over the requested period. The build typically fetches the last 24 hours for overview/detail sparklines, and up to one year (8760 hours) per entity on location detail pages for daily-aggregated historical charts.

### Authentication

The build uses a [Home Assistant long-lived access token](https://developers.home-assistant.io/docs/auth_api/#long-lived-access-token). This token is stored as an environment variable on the build machine and is never embedded in the published site output.

```
HASS_URL=http://homeassistant.local:8123
HASS_TOKEN=<long-lived-access-token>
```

## Node configuration file

A central configuration file (e.g. `src/nodes.config.ts` or similar) maps node identities to display metadata and their HA entity IDs. Adding a new node means adding an entry here; the dashboard will automatically include it on the next build.

Example structure:

```ts
export const nodes = [
  {
    id: "kime-hut",
    name: "Kime Hut",
    elevation: 1427,   // metres
    coordinates: [-40.861, 175.394],
      entities: {
      temperature: "sensor.tarawx_kime_hut_temperature",
      humidity:    "sensor.tarawx_kime_hut_humidity",
      pressure:    "sensor.tarawx_kime_hut_pressure",
      windSpeed:   "sensor.tarawx_kime_hut_wind_speed",
    },
  },
  // ...
];
```
