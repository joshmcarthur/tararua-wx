# Data Sources

All weather data displayed on the dashboard comes exclusively from sensor nodes owned and operated by this project. No external weather APIs (MetService, OpenWeatherMap, etc.) are used.

## MeshCore sensor nodes

Each field node runs MeshCore-based firmware and sends a text beacon on a private channel:

```
tararuawx-476c8d: seq=1271 T=11.1 H=86 P=866 UV=0.0 V=4.04
```

| Key | Measurement | Unit | Shown on the site |
|---|---|---|---|
| `seq` | Beacon counter | — | No |
| `T` | Temperature | °C | Yes |
| `H` | Relative humidity | % | Yes |
| `P` | Barometric pressure at the site | hPa | Yes |
| `L` | Light | lux | No |
| `UV` | UV index | — | No |
| `V` | Battery | V | No |

A node sends only the keys it has sensors for. Temperature is required for a live site. A message without `seq` is ignored.

## MeshMonitor

[MeshMonitor](https://github.com/Yeraze/meshmonitor) stores the messages. The build reads them with one request:

```
GET /api/v1/sources/<source>/messages?channel=<channel>&since=<epoch ms>&limit=<rows>
Authorization: Bearer <token>
```

- MeshCore messages in this API appear to need MeshMonitor 4.17.3 or later.
- Reading times are MeshMonitor's arrival time (`createdAt`), because node clocks are not reliable.
- The channel filter matters. MeshCore identifies the sender of a channel message only by a name in the text, so a node on another channel could use the same name.
- One transmission can arrive more than once. A beacon with the same `seq` as the node's previous one is dropped.
- The endpoint has no paging, so the build requests the whole year at once. 20,000 messages are about 10 MB.

See [deployment](deployment.md#environment-variables) for the settings.

## Node configuration

`src/nodes.config.ts` maps each site to a node. To add a site, add an entry:

```ts
{
  status: 'live',
  id: 'high-ridge',
  name: 'High Ridge',
  elevation: 1300, // metres
  coordinates: [-40.882063, 175.42207],
  meshNode: 'tararuawx-476c8d', // name as shown in MeshMonitor
  deployedAt: '2026-12-26T12:50:00+13:00',
  fields: { temperature: 'T', humidity: 'H', pressure: 'P' },
  // skyGradient, heroSkyGradient and an optional ridgePath
}
```

- `deployedAt` keeps earlier readings, such as tests at home, out of the site's history.
- To replace the hardware at a site, change `meshNode` and `deployedAt`. The history then starts again from the new node.
- The build log lists nodes that send beacons but are not in this file.
