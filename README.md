# 🌍 WorldView — Tactical Intelligence Globe

**A self-hostable real-time 3D tactical globe for global situational awareness.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=fff)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=fff)
![CesiumJS](https://img.shields.io/badge/CesiumJS-3D%20Globe-6CADDF)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express)
[![Live Demo](https://img.shields.io/badge/Live-satellite.petieclark.com-22c55e)](https://satellite.petieclark.com)
![License](https://img.shields.io/badge/License-ISC-blue)

WorldView renders live global intelligence on an interactive 3D CesiumJS globe — flights dead-reckoning at 60fps, satellite orbits computed from live TLEs, real-time AIS ship positions, earthquake events, CCTV feeds, and more — all on a single deployable Node + React app.

> 🌐 **Live deployment:** [satellite.petieclark.com](https://satellite.petieclark.com)

---

## Screenshot

> *(Add a screenshot of the live globe here — tactical overlays, intel feed, satellite tracks)*

---

## Data Layers

| Layer | Source | Notes |
|-------|--------|-------|
| ✈️ **Flights** | FR24 / adsb.fi | ~5,700 airborne; dead-reckoning at 60fps between updates |
| 🛰 **Satellites** | CelesTrak (SGP4) | 148 default (`visual` group); ~14,600 available via selector |
| 🌊 **Ships** | AISStream WebSocket | Live AIS burst pattern via [AIS Relay](https://github.com/petieclark/ais-relay) |
| 🌍 **Earthquakes** | USGS GeoJSON | ~250 events / 24h, magnitude-scaled markers |
| 🚦 **Road Traffic** | OSM / Transport API | Bounding-box road data lookup |
| 📹 **CCTV** | Public feeds | Proxied imagery, toggleable layer |

## Features

- 🌐 **CesiumJS 3D globe** — smooth rotation, zoom, and camera lock on tracked entities
- ⚡ **60fps dead-reckoning** — aircraft positions interpolated between API updates for fluid movement
- 🛰 **SGP4 satellite propagation** — TLE-based orbital math computed client-side
- 🧭 **Tactical overlay controls** — toggle any data layer independently
- 🔒 **Server-side API key proxying** — all third-party secrets stay on the backend, never exposed to the browser
- 🔄 **WebSocket live feed** — real-time push updates for ship and flight data
- 🐳 **Docker deployment** — single `docker compose up` to run

## Docker Quickstart

1. Create runtime env files:
   ```bash
   cp .env.example .env
   cp server/.env.example server/.env
   ```
2. Fill in the values you need.
3. Build and run:
   ```bash
   docker compose up --build
   ```
4. Open <http://localhost:19201>

### Vite build-time env note

Frontend `VITE_*` variables are baked into the bundle during image build. If you change them later, rebuild the image:

```bash
docker compose build --no-cache
docker compose up -d
```

## Manual Development

```bash
npm install
npm run dev:all
```

This starts the Vite frontend and the existing Express backend together.

## Environment Variables

### Frontend (`.env`)

| Variable | Required | Purpose |
|---|---:|---|
| `VITE_GOOGLE_API_KEY` | Optional | Required for 3D tiles; falls back to OpenStreetMap if omitted. Get yours: https://console.cloud.google.com/google/maps-apis Enable "Map Tiles API" → Create an API key → Restrict it (see README). |
| `VITE_CESIUM_ION_TOKEN` | Yes | Only needed if you want Cesium's own terrain/imagery services. Sign up free: https://ion.cesium.com/tokens |
| `WINDY_API_KEY` | Optional | Windy webcam API (reserved, not yet active) Get yours: https://api.windy.com/ |
| `NSW_TRANSPORT_API_KEY` | Optional | Transport for NSW Open Data API Register: https://opendata.transport.nsw.gov.au/ → "My Applications" → Create App |
| `AISSTREAM_API_KEY` | Optional | AISStream.io — Real-time ship/vessel AIS tracking (WebSocket) Get yours: https://aisstream.io/ → Register → API Keys |

### Backend (`server/.env`)

| Variable | Required | Purpose |
|---|---:|---|
| `GOOGLE_MAPS_API_KEY` | Optional | Server-side integration credential. |
| `OPENSKY_CLIENT_ID` | Optional | Register: https://opensky-network.org/ → Login → OAuth → Create Client |
| `OPENSKY_CLIENT_SECRET` | Optional | Server-side integration credential. |
| `AISSTREAM_API_KEY` | Optional | Register: https://aisstream.io/ → API Keys |


## API Endpoints

The Express server exposes the backend routes used by the globe UI, including:

- `GET /api/flights` — aircraft feed aggregation
- `GET /api/satellites?group=stations` — satellite TLE / position data
- `GET /api/earthquakes` — earthquake feed proxy
- `GET /api/traffic/roads?south=&west=&north=&east=` — road data lookup
- `GET /api/ships` — AIS vessel feed
- `GET /api/cctv` and `GET /api/cctv/image` — CCTV metadata and proxied imagery
- `GET /api/health` — backend health details
- `WS /ws` — live websocket feed

## Tech Stack

- React 19
- TypeScript
- Vite 7
- CesiumJS / Resium
- Express 5
- WebSocket (`ws`)

## License

This repository currently declares the **ISC** license.
