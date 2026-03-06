# WorldView

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=fff)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=fff)
![CesiumJS](https://img.shields.io/badge/CesiumJS-3D%20Globe-6CADDF)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express)
![License](https://img.shields.io/badge/License-ISC-blue)

WorldView is a self-hostable tactical intelligence globe built with React, TypeScript, CesiumJS, and an Express backend. It puts real-time or near-real-time flights, satellites, ships, earthquakes, traffic, and CCTV sources onto a tactical 3D globe interface.

## Screenshot

> Screenshot placeholder: replace this section with a production-style globe screenshot showing the Cesium map, tactical overlays, intel feed, and tracking UI.

## Features

- CesiumJS 3D globe UI with React 19 and TypeScript
- Real-time aircraft, ship, satellite, earthquake, and CCTV-oriented layers
- Tactical controls for overlay toggles, tracked entities, and visual modes
- Express backend that proxies upstream data sources and keeps secrets server-side
- WebSocket support for live updates
- Vite build pipeline with a simple Node runtime for deployment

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
