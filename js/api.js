(function (global) {
  'use strict';

  const SkyPulse = (global.SkyPulse = global.SkyPulse || {});

  const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
  const OPEN_METEO_GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';
  const BMKG_ALERTS_RSS_URL = 'https://www.bmkg.go.id/alerts/nowcast/id';

  const WMO_CODE_MAP = {
    0: { label: 'Clear sky', dayIcon: '☀️', nightIcon: '🌙' },
    1: { label: 'Mainly clear', dayIcon: '🌤️', nightIcon: '🌙' },
    2: { label: 'Partly cloudy', dayIcon: '⛅', nightIcon: '☁️' },
    3: { label: 'Overcast', dayIcon: '☁️', nightIcon: '☁️' },
    45: { label: 'Fog', dayIcon: '🌫️', nightIcon: '🌫️' },
    48: { label: 'Depositing rime fog', dayIcon: '🌫️', nightIcon: '🌫️' },
    51: { label: 'Light drizzle', dayIcon: '🌦️', nightIcon: '🌧️' },
    53: { label: 'Moderate drizzle', dayIcon: '🌦️', nightIcon: '🌧️' },
    55: { label: 'Dense drizzle', dayIcon: '🌧️', nightIcon: '🌧️' },
    56: { label: 'Light freezing drizzle', dayIcon: '🌧️', nightIcon: '🌧️' },
    57: { label: 'Dense freezing drizzle', dayIcon: '🌧️', nightIcon: '🌧️' },
    61: { label: 'Slight rain', dayIcon: '🌦️', nightIcon: '🌧️' },
    63: { label: 'Moderate rain', dayIcon: '🌧️', nightIcon: '🌧️' },
    65: { label: 'Heavy rain', dayIcon: '🌧️', nightIcon: '🌧️' },
    66: { label: 'Light freezing rain', dayIcon: '🌧️', nightIcon: '🌧️' },
    67: { label: 'Heavy freezing rain', dayIcon: '🌧️', nightIcon: '🌧️' },
    71: { label: 'Slight snow fall', dayIcon: '❄️', nightIcon: '❄️' },
    73: { label: 'Moderate snow fall', dayIcon: '❄️', nightIcon: '❄️' },
    75: { label: 'Heavy snow fall', dayIcon: '❄️', nightIcon: '❄️' },
    77: { label: 'Snow grains', dayIcon: '❄️', nightIcon: '❄️' },
    80: { label: 'Slight rain showers', dayIcon: '🌦️', nightIcon: '🌧️' },
    81: { label: 'Moderate rain showers', dayIcon: '🌧️', nightIcon: '🌧️' },
    82: { label: 'Violent rain showers', dayIcon: '⛈️', nightIcon: '⛈️' },
    85: { label: 'Slight snow showers', dayIcon: '🌨️', nightIcon: '🌨️' },
    86: { label: 'Heavy snow showers', dayIcon: '🌨️', nightIcon: '🌨️' },
    95: { label: 'Thunderstorm', dayIcon: '⛈️', nightIcon: '⛈️' },
    96: { label: 'Thunderstorm with slight hail', dayIcon: '⛈️', nightIcon: '⛈️' },
    99: { label: 'Thunderstorm with heavy hail', dayIcon: '⛈️', nightIcon: '⛈️' }
  };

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
    const suffix = unit === 'fahrenheit' ? ' mph' : ' km/h';
    return val.toFixed(1) + suffix;
  }

  function windDirectionLabel(degrees) {
    if (typeof degrees !== 'number' || Number.isNaN(degrees)) {
      return 'Changing directions';
    }
    const dirs = [
      'North',
      'Northeast',
      'East',
      'Southeast',
      'South',
      'Southwest',
      'West',
      'Northwest'
    ];
    const idx = Math.round((((degrees % 360) + 360) % 360) / 45) % 8;
    return `From ${dirs[idx]}`;
  }

  function windStrengthLabel(kmh) {
    if (typeof kmh !== 'number' || Number.isNaN(kmh)) {
      return 'Wind speed';
    }
    if (kmh < 6) {
      return 'Calm air';
    }
    if (kmh < 20) {
      return 'Light breeze';
    }
    if (kmh < 39) {
      return 'Moderate wind';
    }
    if (kmh < 62) {
      return 'Strong wind';
    }
    return 'Very strong wind';
  }

  function getWeatherInfo(code, isDay) {
    const entry = WMO_CODE_MAP[code] || {
      label: 'Weather update',
      dayIcon: '🌤️',
      nightIcon: '🌙'
    };
    const icon = isDay === 0 ? entry.nightIcon : entry.dayIcon;
    return { label: entry.label, icon };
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
      throw new Error('Malformed CAP XML document');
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
      throw new Error(`Open-Meteo returned HTTP ${response.status}`);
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
      language: 'en',
      format: 'json'
    });

    const response = await fetchWithTimeout(`${OPEN_METEO_GEOCODING_URL}?${params.toString()}`, 10000);
    if (!response.ok) {
      throw new Error(`Geocoding returned HTTP ${response.status}`);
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

  async function fetchBmkgAlertDetail(link) {
    const safeUrl = safeHttpsUrl(link, 'bmkg.go.id');
    if (!safeUrl) {
      throw new Error('Invalid BMKG alert detail URL');
    }
    const response = await fetchWithTimeout(safeUrl, 10000);
    if (!response.ok) {
      throw new Error(`BMKG CAP detail returned HTTP ${response.status}`);
    }
    const xmlText = await response.text();
    return parseCapAlertXml(xmlText);
  }

  async function fetchBmkgAlerts(detailCache) {
    const cache = detailCache || {};
    const response = await fetchWithTimeout(BMKG_ALERTS_RSS_URL, 12000);
    if (!response.ok) {
      throw new Error(`BMKG RSS returned HTTP ${response.status}`);
    }
    const xmlText = await response.text();
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length > 0) {
      throw new Error('Malformed BMKG RSS XML');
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
    parseCapAlertXml,
    fetchWeather,
    searchLocations,
    fetchBmkgAlertDetail,
    fetchBmkgAlerts
  };
})(window);
