(function (global) {
  'use strict';

  const SkyPulse = (global.SkyPulse = global.SkyPulse || {});

  const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
  const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  const BMKG_ALERTS_RSS_URL = 'https://www.bmkg.go.id/alerts/nowcast/id';

  const WMO_CODE_MAP = {
    0: { label: 'Cerah', kind: 'clear' },
    1: { label: 'Cerah Berawan', kind: 'partly-cloudy' },
    2: { label: 'Berawan Sebagian', kind: 'partly-cloudy' },
    3: { label: 'Mendung / Berawan', kind: 'cloudy' },
    45: { label: 'Berkabut', kind: 'fog' },
    48: { label: 'Kabut Tebal', kind: 'fog' },
    51: { label: 'Gerimis Ringan', kind: 'drizzle' },
    53: { label: 'Gerimis Sedang', kind: 'drizzle' },
    55: { label: 'Gerimis Lebat', kind: 'rain' },
    56: { label: 'Gerimis Dingin', kind: 'rain' },
    57: { label: 'Gerimis Beku', kind: 'rain' },
    61: { label: 'Hujan Ringan', kind: 'rain' },
    63: { label: 'Hujan Sedang', kind: 'rain' },
    65: { label: 'Hujan Lebat', kind: 'heavy-rain' },
    66: { label: 'Hujan Dingin', kind: 'rain' },
    67: { label: 'Hujan Beku Lebat', kind: 'heavy-rain' },
    71: { label: 'Salju Ringan', kind: 'snow' },
    73: { label: 'Salju Sedang', kind: 'snow' },
    75: { label: 'Salju Lebat', kind: 'snow' },
    77: { label: 'Butiran Salju', kind: 'snow' },
    80: { label: 'Hujan Ringan Lokal', kind: 'drizzle' },
    81: { label: 'Hujan Sedang Lokal', kind: 'rain' },
    82: { label: 'Hujan Sangat Lebat', kind: 'thunderstorm' },
    85: { label: 'Hujan Salju Ringan', kind: 'snow' },
    86: { label: 'Hujan Salju Lebat', kind: 'snow' },
    95: { label: 'Hujan Disertai Petir', kind: 'thunderstorm' },
    96: { label: 'Badai Petir & Hujan Es', kind: 'thunderstorm' },
    99: { label: 'Badai Petir Hebat', kind: 'thunderstorm' }
  };

  const WEATHER_SVG_MAP = {
    'clear-day':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<circle cx="32" cy="32" r="14" fill="#FFB300"/>' +
      '<g stroke="#FFA000" stroke-width="3.5" stroke-linecap="round">' +
      '<line x1="32" y1="6" x2="32" y2="12"/><line x1="32" y1="52" x2="32" y2="58"/>' +
      '<line x1="6" y1="32" x2="12" y2="32"/><line x1="52" y1="32" x2="58" y2="32"/>' +
      '<line x1="13.6" y1="13.6" x2="17.8" y2="17.8"/><line x1="46.2" y1="46.2" x2="50.4" y2="50.4"/>' +
      '<line x1="50.4" y1="13.6" x2="46.2" y2="17.8"/><line x1="17.8" y1="46.2" x2="13.6" y2="50.4"/>' +
      '</g></svg>',
    'clear-night':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M39.5 14A18 18 0 1 0 50 41.5 15.5 15.5 0 0 1 39.5 14z" fill="#FBC02D"/>' +
      '<circle cx="48" cy="18" r="2.5" fill="#FFD54F"/>' +
      '<circle cx="53" cy="28" r="1.8" fill="#FFE082"/>' +
      '</svg>',
    'partly-cloudy-day':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<circle cx="41" cy="22" r="11" fill="#FFB300"/>' +
      '<path d="M21 47h24a9 9 0 0 0 1.4-17.88A13.5 13.5 0 0 0 19.8 31 8.5 8.5 0 0 0 21 47z" fill="#DCE8F5" stroke="#90A4AE" stroke-width="1.5"/>' +
      '<path d="M20 46h23.5a8.5 8.5 0 0 0 1.2-16.9A13 13 0 0 0 19 31a8 8 0 0 0 1 15z" fill="#FFFFFF"/>' +
      '</svg>',
    'partly-cloudy-night':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M44 12a12 12 0 1 0 8 18.8A10.5 10.5 0 0 1 44 12z" fill="#FBC02D"/>' +
      '<path d="M20 47h24a8.5 8.5 0 0 0 1.2-16.9A13 13 0 0 0 19 31.8 8 8 0 0 0 20 47z" fill="#CBD5E1" stroke="#64748B" stroke-width="1.5"/>' +
      '</svg>',
    cloudy:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M24 38h23a7 7 0 0 0 1-13.9A10.5 10.5 0 0 0 27.5 25 6.8 6.8 0 0 0 24 38z" fill="#94A3B8"/>' +
      '<path d="M17 47h27a8.5 8.5 0 0 0 1.2-16.9A13 13 0 0 0 19 31.8 8 8 0 0 0 17 47z" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1.5"/>' +
      '</svg>',
    fog:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M18 37h27a7.5 7.5 0 0 0 1-14.9A11.5 11.5 0 0 0 22.5 23 7.2 7.2 0 0 0 18 37z" fill="#CBD5E1"/>' +
      '<g stroke="#64748B" stroke-width="3" stroke-linecap="round">' +
      '<line x1="14" y1="44" x2="50" y2="44"/><line x1="18" y1="51" x2="46" y2="51"/>' +
      '</g></svg>',
    drizzle:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M18 38h27a8 8 0 0 0 1.1-15.9A12 12 0 0 0 21.5 23.5 7.5 7.5 0 0 0 18 38z" fill="#CBD5E1" stroke="#94A3B8" stroke-width="1.5"/>' +
      '<g stroke="#0288D1" stroke-width="3" stroke-linecap="round">' +
      '<line x1="23" y1="44" x2="21" y2="50"/><line x1="33" y1="44" x2="31" y2="50"/><line x1="43" y1="44" x2="41" y2="50"/>' +
      '</g></svg>',
    rain:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M17 37h28a8 8 0 0 0 1.1-15.9A12.5 12.5 0 0 0 21 22.5 7.8 7.8 0 0 0 17 37z" fill="#94A3B8" stroke="#64748B" stroke-width="1.5"/>' +
      '<g stroke="#0288D1" stroke-width="3.2" stroke-linecap="round">' +
      '<line x1="22" y1="43" x2="18.5" y2="53"/><line x1="32" y1="43" x2="28.5" y2="53"/><line x1="42" y1="43" x2="38.5" y2="53"/>' +
      '</g></svg>',
    'heavy-rain':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M17 36h28a8 8 0 0 0 1.1-15.9A12.5 12.5 0 0 0 21 21.5 7.8 7.8 0 0 0 17 36z" fill="#64748B"/>' +
      '<g stroke="#0288D1" stroke-width="3.2" stroke-linecap="round">' +
      '<line x1="20" y1="42" x2="16" y2="54"/><line x1="29" y1="42" x2="25" y2="54"/>' +
      '<line x1="38" y1="42" x2="34" y2="54"/><line x1="46" y1="42" x2="42" y2="54"/>' +
      '</g></svg>',
    thunderstorm:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M17 36h28a8 8 0 0 0 1.1-15.9A12.5 12.5 0 0 0 21 21.5 7.8 7.8 0 0 0 17 36z" fill="#475569"/>' +
      '<polygon points="34,36 26,48 32,48 29,58 40,44 33,44" fill="#FFB300"/>' +
      '<g stroke="#38BDF8" stroke-width="2.8" stroke-linecap="round">' +
      '<line x1="20" y1="42" x2="17" y2="51"/><line x1="45" y1="42" x2="42" y2="51"/>' +
      '</g></svg>',
    snow:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true">' +
      '<path d="M18 37h27a8 8 0 0 0 1-15.9A12 12 0 0 0 21.5 22.5 7.5 7.5 0 0 0 18 37z" fill="#CBD5E1"/>' +
      '<g fill="#38BDF8"><circle cx="22" cy="46" r="2.8"/><circle cx="32" cy="50" r="2.8"/><circle cx="42" cy="46" r="2.8"/></g>' +
      '</svg>'
  };

  const UI_SVG_MAP = {
    umbrella:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M23 12a11.05 11.05 0 0 0-22 0zm-5 7a3 3 0 0 1-6 0v-7"/>' +
      '</svg>',
    'shield-check':
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>' +
      '</svg>',
    warning:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>' +
      '</svg>',
    sun:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>' +
      '</svg>',
    droplet:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>' +
      '</svg>',
    thermometer:
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>' +
      '</svg>'
  };

  function createSvgFromConst(svgText, sizePx) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const svg = doc.documentElement;
    if (sizePx) {
      svg.setAttribute('width', String(sizePx));
      svg.setAttribute('height', String(sizePx));
    }
    return document.importNode(svg, true);
  }

  function createWeatherIcon(kind, isDay, sizePx) {
    let key = kind || 'partly-cloudy';
    if (key === 'clear' || key === 'partly-cloudy') {
      key = `${key}-${isDay === 0 ? 'night' : 'day'}`;
    }
    const svgText = WEATHER_SVG_MAP[key] || WEATHER_SVG_MAP['partly-cloudy-day'];
    return createSvgFromConst(svgText, sizePx || 28);
  }

  function createUiIcon(name, sizePx) {
    const svgText = UI_SVG_MAP[name] || UI_SVG_MAP['shield-check'];
    return createSvgFromConst(svgText, sizePx || 18);
  }

  function safeHttpsUrl(rawUrl, allowedHostPrefix) {
    if (!rawUrl || typeof rawUrl !== 'string') {
      return null;
    }
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') {
        return null;
      }
      if (allowedHostPrefix && !parsed.hostname.endsWith(allowedHostPrefix)) {
        return null;
      }
      return parsed.toString();
    } catch (_) {
      return null;
    }
  }

  function toDisplayTemp(celsius, unit) {
    if (typeof celsius !== 'number' || Number.isNaN(celsius)) {
      return null;
    }
    if (unit === 'fahrenheit') {
      return (celsius * 9) / 5 + 32;
    }
    return celsius;
  }

  function formatTemp(celsius, unit, decimals) {
    const val = toDisplayTemp(celsius, unit);
    if (val === null) {
      return '--';
    }
    const places = typeof decimals === 'number' ? decimals : 1;
    const suffix = unit === 'fahrenheit' ? '°F' : '°C';
    return val.toFixed(places) + suffix;
  }

  function toDisplayWind(kmh, unit) {
    if (typeof kmh !== 'number' || Number.isNaN(kmh)) {
      return null;
    }
    if (unit === 'fahrenheit') {
      return kmh * 0.621371;
    }
    return kmh;
  }

  function formatWind(kmh, unit) {
    const val = toDisplayWind(kmh, unit);
    if (val === null) {
      return '--';
    }
    const suffix = unit === 'fahrenheit' ? ' mph' : ' km/jam';
    return val.toFixed(1) + suffix;
  }

  function windDirectionLabel(degrees) {
    if (typeof degrees !== 'number' || Number.isNaN(degrees)) {
      return 'Arah angin berubah-ubah';
    }
    const dirs = [
      'Utara',
      'Timur Laut',
      'Timur',
      'Tenggara',
      'Selatan',
      'Barat Daya',
      'Barat',
      'Barat Laut'
    ];
    const idx = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
    return `Dari arah ${dirs[idx]}`;
  }

  function windStrengthLabel(kmh) {
    if (typeof kmh !== 'number' || Number.isNaN(kmh)) {
      return 'Kecepatan angin';
    }
    if (kmh < 6) {
      return 'Udara tenang';
    }
    if (kmh < 20) {
      return 'Angin sepoi-sepoi';
    }
    if (kmh < 39) {
      return 'Angin sedang';
    }
    if (kmh < 62) {
      return 'Angin kencang';
    }
    return 'Angin sangat kencang';
  }

  function getWeatherInfo(code, isDay) {
    const entry = WMO_CODE_MAP[code] || {
      label: 'Pembaruan Cuaca',
      kind: 'partly-cloudy'
    };
    return {
      label: entry.label,
      kind: entry.kind,
      isDay: isDay === 0 ? 0 : 1
    };
  }

  function formatIndonesianDateTime(isoString) {
    if (!isoString || typeof isoString !== 'string') {
      return '--';
    }
    const datePart = isoString.slice(0, 10);
    const timePart = isoString.slice(11, 16);
    const parsed = new Date(`${datePart}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return isoString.replace('T', ' ');
    }
    const formattedDate = parsed.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    return timePart ? `${formattedDate}, ${timePart}` : formattedDate;
  }

  function formatIndonesianDay(isoDate) {
    if (!isoDate) {
      return '';
    }
    const parsed = new Date(`${isoDate}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return isoDate;
    }
    return parsed.toLocaleDateString('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    });
  }

  function formatRssDateIndonesian(pubDate) {
    if (!pubDate || typeof pubDate !== 'string') {
      return '';
    }
    const parsed = new Date(pubDate);
    if (Number.isNaN(parsed.getTime())) {
      return pubDate;
    }
    const datePart = parsed.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
    const timePart = parsed.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    return `${datePart}, ${timePart}`;
  }

  function formatReadableBmkgText(text) {
    if (!text || typeof text !== 'string') {
      return '';
    }
    const preserveUpper = new Set(['WIB', 'WITA', 'WIT', 'BMKG', 'DKI', 'DIY', 'NTB', 'NTT', 'RI']);
    const monthMap = {
      January: 'Januari',
      February: 'Februari',
      March: 'Maret',
      April: 'April',
      May: 'Mei',
      June: 'Juni',
      July: 'Juli',
      August: 'Agustus',
      September: 'September',
      October: 'Oktober',
      November: 'November',
      December: 'Desember'
    };
    let result = text.replace(/\b([A-Z]{2,}(?:\s+[A-Z]{2,})*)\b/g, (segment) => {
      return segment
        .split(/\s+/)
        .map((word) => {
          if (preserveUpper.has(word)) {
            return word;
          }
          return word.charAt(0) + word.slice(1).toLowerCase();
        })
        .join(' ');
    });
    result = result.replace(
      /\b(January|February|March|April|May|June|July|August|September|October|November|December)\b/g,
      (m) => monthMap[m] || m
    );
    return result;
  }

  function getXmlText(parent, tagName) {
    if (!parent) {
      return '';
    }
    const nodes = parent.getElementsByTagName(tagName);
    if (!nodes || nodes.length === 0) {
      return '';
    }
    return (nodes[0].textContent || '').trim();
  }

  function parseCapPolygonString(polyText) {
    if (!polyText) {
      return [];
    }
    const coords = [];
    const tokens = polyText.trim().split(/\s+/);
    for (let i = 0; i < tokens.length; i += 1) {
      const parts = tokens[i].split(',');
      if (parts.length !== 2) {
        continue;
      }
      const lat = Number.parseFloat(parts[0]);
      const lon = Number.parseFloat(parts[1]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lon) <= 180
      ) {
        coords.push([lat, lon]);
      }
    }
    return coords.length >= 3 ? coords : [];
  }

  function parseCapAlertXml(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length > 0) {
      throw new Error('Dokumen CAP XML tidak valid');
    }

    const infoNode = doc.getElementsByTagName('info')[0] || doc.documentElement;
    const areaNodes = doc.getElementsByTagName('area');
    const areaDescs = [];
    const polygons = [];

    for (let i = 0; i < areaNodes.length; i += 1) {
      const desc = getXmlText(areaNodes[i], 'areaDesc');
      if (desc) {
        areaDescs.push(desc);
      }
      const polyNodes = areaNodes[i].getElementsByTagName('polygon');
      for (let j = 0; j < polyNodes.length; j += 1) {
        const parsedPoly = parseCapPolygonString(polyNodes[j].textContent || '');
        if (parsedPoly.length > 0) {
          polygons.push(parsedPoly);
        }
      }
    }

    return {
      identifier: getXmlText(doc.documentElement, 'identifier'),
      sent: getXmlText(doc.documentElement, 'sent'),
      event: getXmlText(infoNode, 'event'),
      urgency: getXmlText(infoNode, 'urgency'),
      severity: getXmlText(infoNode, 'severity'),
      certainty: getXmlText(infoNode, 'certainty'),
      effective: getXmlText(infoNode, 'effective'),
      expires: getXmlText(infoNode, 'expires'),
      senderName: getXmlText(infoNode, 'senderName'),
      headline: getXmlText(infoNode, 'headline'),
      description: getXmlText(infoNode, 'description'),
      web: safeHttpsUrl(getXmlText(infoNode, 'web'), 'bmkg.go.id'),
      areaDesc: areaDescs.join(', '),
      polygons
    };
  }

  async function fetchWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timer = global.setTimeout(() => controller.abort(), timeoutMs || 12000);
    try {
      return await fetch(url, { signal: controller.signal });
    } finally {
      global.clearTimeout(timer);
    }
  }

  async function fetchWeather(lat, lon) {
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lon),
      current: [
        'temperature_2m',
        'relative_humidity_2m',
        'apparent_temperature',
        'is_day',
        'weather_code',
        'wind_speed_10m',
        'wind_direction_10m'
      ].join(','),
      hourly: [
        'temperature_2m',
        'precipitation_probability',
        'precipitation',
        'weather_code'
      ].join(','),
      daily: [
        'weather_code',
        'temperature_2m_max',
        'temperature_2m_min',
        'precipitation_sum',
        'precipitation_probability_max'
      ].join(','),
      timezone: 'auto',
      forecast_days: '7'
    });

    const response = await fetchWithTimeout(`${OPEN_METEO_FORECAST_URL}?${params.toString()}`, 12000);
    if (!response.ok) {
      throw new Error(`Open-Meteo HTTP ${response.status}`);
    }

    const raw = await response.json();
    const currentRaw = raw.current || raw.current_weather || {};

    const hourlyRaw = raw.hourly || {};
    const hourlyTimes = Array.isArray(hourlyRaw.time) ? hourlyRaw.time : [];
    const hourly = hourlyTimes.map((time, idx) => ({
      time,
      temperature: hourlyRaw.temperature_2m ? hourlyRaw.temperature_2m[idx] : null,
      precipitationProbability: hourlyRaw.precipitation_probability
        ? hourlyRaw.precipitation_probability[idx]
        : 0,
      precipitation: hourlyRaw.precipitation ? hourlyRaw.precipitation[idx] : 0,
      weatherCode: hourlyRaw.weather_code ? hourlyRaw.weather_code[idx] : 0
    }));

    const dailyRaw = raw.daily || {};
    const dailyTimes = Array.isArray(dailyRaw.time) ? dailyRaw.time : [];
    const daily = dailyTimes.map((date, idx) => ({
      date,
      weatherCode: dailyRaw.weather_code ? dailyRaw.weather_code[idx] : 0,
      tempMax: dailyRaw.temperature_2m_max ? dailyRaw.temperature_2m_max[idx] : null,
      tempMin: dailyRaw.temperature_2m_min ? dailyRaw.temperature_2m_min[idx] : null,
      precipitationSum: dailyRaw.precipitation_sum ? dailyRaw.precipitation_sum[idx] : 0,
      precipitationProbMax: dailyRaw.precipitation_probability_max
        ? dailyRaw.precipitation_probability_max[idx]
        : 0
    }));

    return {
      fetchedAt: new Date().toISOString(),
      latitude: raw.latitude,
      longitude: raw.longitude,
      timezone: raw.timezone || 'UTC',
      timezoneAbbreviation: raw.timezone_abbreviation || '',
      utcOffsetSeconds: typeof raw.utc_offset_seconds === 'number' ? raw.utc_offset_seconds : 0,
      current: {
        time: currentRaw.time || new Date().toISOString(),
        temperature:
          typeof currentRaw.temperature_2m === 'number'
            ? currentRaw.temperature_2m
            : currentRaw.temperature,
        relativeHumidity: currentRaw.relative_humidity_2m,
        apparentTemperature: currentRaw.apparent_temperature,
        isDay: typeof currentRaw.is_day === 'number' ? currentRaw.is_day : 1,
        weatherCode:
          typeof currentRaw.weather_code === 'number'
            ? currentRaw.weather_code
            : currentRaw.weathercode || 0,
        windSpeed:
          typeof currentRaw.wind_speed_10m === 'number'
            ? currentRaw.wind_speed_10m
            : currentRaw.windspeed,
        windDirection:
          typeof currentRaw.wind_direction_10m === 'number'
            ? currentRaw.wind_direction_10m
            : currentRaw.winddirection
      },
      hourly,
      daily
    };
  }

  async function searchLocations(query) {
    const trimmed = (query || '').trim();
    if (trimmed.length < 2) {
      return [];
    }

    const params = new URLSearchParams({
      name: trimmed,
      count: '6',
      language: 'id',
      format: 'json'
    });

    const response = await fetchWithTimeout(`${OPEN_METEO_GEOCODING_URL}?${params.toString()}`, 10000);
    if (!response.ok) {
      throw new Error(`Geocoding HTTP ${response.status}`);
    }

    const raw = await response.json();
    const results = Array.isArray(raw.results) ? raw.results : [];
    return results.map((item) => ({
      id: `${item.id || `${item.latitude},${item.longitude}`}`,
      name: item.name,
      admin1: item.admin1 || '',
      country: item.country || '',
      countryCode: item.country_code || '',
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone || 'auto'
    }));
  }

  async function reverseGeocode(lat, lon) {
    const coordLabel = `Titik Peta (${Number(lat).toFixed(2)}, ${Number(lon).toFixed(2)})`;
    const fallback = {
      id: `pin-${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`,
      name: coordLabel,
      admin1: 'Koordinat Pilihan Peta',
      country: '',
      countryCode: '',
      latitude: Number(lat),
      longitude: Number(lon),
      timezone: 'auto'
    };

    const isFileProtocol = global.location && global.location.protocol === 'file:';
    if (isFileProtocol || !navigator.onLine) {
      return fallback;
    }

    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        lat: String(lat),
        lon: String(lon),
        'accept-language': 'id',
        zoom: '12'
      });
      const response = await fetchWithTimeout(
        `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
        4500
      );
      if (!response.ok) {
        return fallback;
      }
      const raw = await response.json();
      if (!raw || raw.error || !raw.address) {
        return fallback;
      }
      const addr = raw.address;
      const primary =
        addr.suburb ||
        addr.village ||
        addr.town ||
        addr.city_district ||
        addr.municipality ||
        addr.city ||
        addr.county ||
        addr.state_district ||
        addr.state ||
        raw.name;
      if (!primary) {
        return fallback;
      }
      const region = addr.city || addr.county || addr.state || '';
      return {
        id: `pin-${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`,
        name: primary,
        admin1: region && region !== primary ? region : addr.state && addr.state !== primary ? addr.state : '',
        country: addr.country || '',
        countryCode: (addr.country_code || '').toUpperCase(),
        latitude: Number(lat),
        longitude: Number(lon),
        timezone: 'auto'
      };
    } catch (_) {
      return fallback;
    }
  }

  async function fetchBmkgAlertDetail(link) {
    const safeUrl = safeHttpsUrl(link, 'bmkg.go.id');
    if (!safeUrl) {
      throw new Error('URL detail BMKG tidak valid');
    }
    const response = await fetchWithTimeout(safeUrl, 10000);
    if (!response.ok) {
      throw new Error(`BMKG CAP HTTP ${response.status}`);
    }
    const xmlText = await response.text();
    return parseCapAlertXml(xmlText);
  }

  async function fetchBmkgAlerts(detailCache) {
    const cache = detailCache || {};
    const response = await fetchWithTimeout(BMKG_ALERTS_RSS_URL, 12000);
    if (!response.ok) {
      throw new Error(`BMKG RSS HTTP ${response.status}`);
    }
    const xmlText = await response.text();
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length > 0) {
      throw new Error('XML RSS BMKG tidak valid');
    }

    const channel = doc.getElementsByTagName('channel')[0];
    const channelPubDate = getXmlText(channel, 'pubDate');
    const items = doc.getElementsByTagName('item');
    const alerts = [];

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const title = getXmlText(item, 'title');
      const rawLink = getXmlText(item, 'link');
      const safeLink = safeHttpsUrl(rawLink, 'bmkg.go.id');
      const description = getXmlText(item, 'description');
      const pubDate = getXmlText(item, 'pubDate') || channelPubDate;
      if (!title) {
        continue;
      }

      const idMatch = safeLink ? safeLink.match(/\/([^/]+?)(?:_alert)?\.xml$/i) : null;
      const id = idMatch ? idMatch[1] : `bmkg-${i}-${title.slice(0, 18)}`;
      const cachedDetail = safeLink && cache[safeLink] ? cache[safeLink] : null;

      alerts.push({
        id,
        title,
        link: safeLink,
        description,
        pubDate,
        detail: cachedDetail
      });
    }

    // Hydrate up to 10 uncached CAP XML details sequentially in small batches to respect 60 req/min limit.
    const toHydrate = alerts.filter((alert) => alert.link && !alert.detail).slice(0, 10);
    const concurrency = 3;
    for (let i = 0; i < toHydrate.length; i += concurrency) {
      const chunk = toHydrate.slice(i, i + concurrency);
      const settled = await Promise.allSettled(
        chunk.map(async (alert) => {
          const detail = await fetchBmkgAlertDetail(alert.link);
          alert.detail = detail;
          cache[alert.link] = detail;
        })
      );
      void settled;
    }

    return {
      fetchedAt: new Date().toISOString(),
      pubDate: channelPubDate,
      alerts
    };
  }

  SkyPulse.api = {
    safeHttpsUrl,
    toDisplayTemp,
    formatTemp,
    toDisplayWind,
    formatWind,
    windDirectionLabel,
    windStrengthLabel,
    getWeatherInfo,
    createWeatherIcon,
    createUiIcon,
    formatIndonesianDateTime,
    formatIndonesianDay,
    formatRssDateIndonesian,
    formatReadableBmkgText,
    parseCapAlertXml,
    fetchWeather,
    searchLocations,
    reverseGeocode,
    fetchBmkgAlertDetail,
    fetchBmkgAlerts
  };
})(window);
