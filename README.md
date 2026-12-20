# SkyPulse — Weather Intelligence Dashboard

SkyPulse is a responsive, static-first HTML/CSS/JavaScript weather intelligence dashboard combining real-time Open-Meteo weather forecasts and geocoding with live BMKG Common Alerting Protocol (CAP) severe weather warnings and an interactive Leaflet map.

## Features

- **Live Current Conditions:** Displays temperature, apparent temperature, relative humidity, wind speed and direction, and WMO weather conditions with automatic day/night icons.
- **Interactive Weather Charts:** Hourly temperature and precipitation probability trends (12h/24h/48h) plus 7-day high/low and rain charts built with Chart.js, paired with accessible screen-reader data tables.
- **BMKG Severe Weather Alerts:** Fetches live Indonesian early weather warnings (*Peringatan Dini Cuaca*) from BMKG CAP RSS/XML feeds, expands full alert details, and overlays CAP `<polygon>` zones directly onto the interactive map.
- **Interactive Map:** Powered by Leaflet and OpenStreetMap tiles with location markers and clickable alert polygons.
- **Location Search & Favorites:** Powered by Open-Meteo Geocoding API with `localStorage` persistence for favorite locations, recent searches, and quick presets.
- **Settings & Offline Resilience:** Supports °C/°F and km/h/mph unit conversion without reloading, configurable auto-refresh intervals (1, 5, 15, 30 min, or Off), Light/Dark theme persistence, and offline fallback from cached `localStorage` data.

## Project Structure

```text
/index.html
/404.html
/manifest.json
/README.md
/assets/
  logo.svg
/css/
  style.css
/js/
  api.js      # Open-Meteo & BMKG CAP XML integration + WMO helpers
  chart.js    # Chart.js setup, theming, and unit-aware rendering
  map.js      # Leaflet map, location marker, and BMKG CAP polygons
  app.js      # Application state, navigation, polling, and DOM rendering
```

## Local Development

Serve the directory over any static web server (such as Laragon, PHP built-in server, or VS Code Live Server):

```bash
php -S 127.0.0.1:8080
```

Then open `http://127.0.0.1:8080` (or `http://skypulse.test` if configured in Laragon).

## Data Sources & Attribution

- **Data sources: BMKG (BMKG.go.id) and Open-Meteo (open-meteo.com)**
- **BMKG CAP Nowcast Alerts:** `https://www.bmkg.go.id/alerts/nowcast/id`
- **Open-Meteo Weather & Geocoding APIs:** Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- **Map Tiles:** &copy; OpenStreetMap contributors
