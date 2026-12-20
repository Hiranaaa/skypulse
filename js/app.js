(function (global) {
  'use strict';

  const SkyPulse = (global.SkyPulse = global.SkyPulse || {});

  const STORAGE_KEYS = {
    SETTINGS: 'skypulse_settings',
    LOCATION: 'skypulse_location',
    FAVORITES: 'skypulse_favorites',
    RECENT: 'skypulse_recent',
    WEATHER_CACHE: 'skypulse_weather_cache',
    ALERTS_CACHE: 'skypulse_alerts_cache',
    CAP_DETAIL_CACHE: 'skypulse_cap_detail_cache'
  };

  const DEFAULT_LOCATION = {
    id: '1642911',
    name: 'Jakarta',
    admin1: 'Jakarta',
    country: 'Indonesia',
    countryCode: 'ID',
    latitude: -6.21462,
    longitude: 106.84513,
    timezone: 'Asia/Jakarta'
  };

  const PRESET_LOCATIONS = [
    DEFAULT_LOCATION,
    { id: '1650357', name: 'Bandung', admin1: 'West Java', country: 'Indonesia', latitude: -6.92222, longitude: 107.60694, timezone: 'Asia/Jakarta' },
    { id: '1625822', name: 'Surabaya', admin1: 'East Java', country: 'Indonesia', latitude: -7.24917, longitude: 112.75083, timezone: 'Asia/Jakarta' },
    { id: '1621177', name: 'Yogyakarta', admin1: 'Yogyakarta', country: 'Indonesia', latitude: -7.78278, longitude: 110.36083, timezone: 'Asia/Jakarta' },
    { id: '1645528', name: 'Denpasar', admin1: 'Bali', country: 'Indonesia', latitude: -8.65, longitude: 115.21667, timezone: 'Asia/Makassar' },
    { id: '1634614', name: 'Medan', admin1: 'North Sumatra', country: 'Indonesia', latitude: 3.58333, longitude: 98.66667, timezone: 'Asia/Jakarta' },
    { id: '1880252', name: 'Singapore', admin1: '', country: 'Singapore', latitude: 1.28967, longitude: 103.85007, timezone: 'Asia/Singapore' },
    { id: '1850147', name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', latitude: 35.6895, longitude: 139.69171, timezone: 'Asia/Tokyo' }
  ];

  const DEFAULT_SETTINGS = {
    unit: 'celsius',
    refreshMinutes: 15,
    theme: 'light'
  };

  const state = {
    activeView: 'dashboard',
    forecastTab: 'hourly',
    trendHours: 12,
    settings: { ...DEFAULT_SETTINGS },
    location: { ...DEFAULT_LOCATION },
    favorites: [],
    recent: [],
    weather: null,
    weatherIsOffline: false,
    alertsData: { fetchedAt: null, pubDate: '', alerts: [] },
    alertsIsOffline: false,
    alertsFilter: '',
    alertsNearOnly: false,
    expandedAlertIds: {},
    capDetailCache: {},
    refreshTimerId: null,
    searchDebounceId: null,
    toastTimerId: null,
    isRefreshing: false
  };

  const el = {};

  function readStorage(key, fallback) {
    try {
      const raw = global.localStorage.getItem(key);
      if (!raw) {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (_) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota or private browsing errors gracefully.
    }
  }

  function getLocationKey(loc) {
    return `${Number(loc.latitude).toFixed(3)},${Number(loc.longitude).toFixed(3)}`;
  }

  function formatLocationLabel(loc) {
    if (!loc) {
      return 'Unknown Location';
    }
    const parts = [loc.name];
    if (loc.admin1 && loc.admin1 !== loc.name) {
      parts.push(loc.admin1);
    }
    if (loc.country) {
      parts.push(loc.country);
    }
    return parts.filter(Boolean).join(', ');
  }

  function cacheElements() {
    el.body = document.body;
    el.menuToggleBtn = document.getElementById('menuToggleBtn');
    el.sidebar = document.getElementById('sidebar');
    el.sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
    el.sidebarBackdrop = document.getElementById('sidebarBackdrop');
    el.toastNotice = document.getElementById('toastNotice');
    el.brandLogoLink = document.getElementById('brandLogoLink');

    el.headerSearchForm = document.getElementById('headerSearchForm');
    el.headerSearchInput = document.getElementById('headerSearchInput');
    el.headerSearchResults = document.getElementById('headerSearchResults');

    el.statusBadge = document.getElementById('statusBadge');
    el.statusBadgeText = document.getElementById('statusBadgeText');
    el.quickUnitBtn = document.getElementById('quickUnitBtn');
    el.quickUnitLabel = document.getElementById('quickUnitLabel');
    el.themeToggleBtn = document.getElementById('themeToggleBtn');
    el.themeIconSun = document.getElementById('themeIconSun');
    el.themeIconMoon = document.getElementById('themeIconMoon');
    el.refreshBtn = document.getElementById('refreshBtn');
    el.headerSettingsBtn = document.getElementById('headerSettingsBtn');

    el.statusBanner = document.getElementById('statusBanner');
    el.locationContextBar = document.getElementById('locationContextBar');
    el.currentLocationName = document.getElementById('currentLocationName');
    el.currentLocationMeta = document.getElementById('currentLocationMeta');
    el.lastUpdatedText = document.getElementById('lastUpdatedText');
    el.toggleFavoriteBtn = document.getElementById('toggleFavoriteBtn');
    el.geolocateBtn = document.getElementById('geolocateBtn');
    el.quickCityStrip = document.getElementById('quickCityStrip');

    el.weatherAdviceCard = document.getElementById('weatherAdviceCard');
    el.adviceMainIcon = document.getElementById('adviceMainIcon');
    el.adviceHeadline = document.getElementById('adviceHeadline');
    el.adviceSubline = document.getElementById('adviceSubline');
    el.adviceActionBtn = document.getElementById('adviceActionBtn');
    el.adviceTipsList = document.getElementById('adviceTipsList');

    el.currentTemp = document.getElementById('currentTemp');
    el.currentConditionIcon = document.getElementById('currentConditionIcon');
    el.currentConditionText = document.getElementById('currentConditionText');
    el.currentApparent = document.getElementById('currentApparent');
    el.currentDayNight = document.getElementById('currentDayNight');
    el.currentHumidity = document.getElementById('currentHumidity');
    el.humidityComfortText = document.getElementById('humidityComfortText');
    el.currentWind = document.getElementById('currentWind');
    el.currentWindStrength = document.getElementById('currentWindStrength');
    el.currentWindDir = document.getElementById('currentWindDir');
    el.currentAlertCount = document.getElementById('currentAlertCount');
    el.currentAlertStatus = document.getElementById('currentAlertStatus');

    el.trendChartSummary = document.getElementById('trendChartSummary');
    el.toggleDashboardTableBtn = document.getElementById('toggleDashboardTableBtn');
    el.dashboardTrendTableWrap = document.getElementById('dashboardTrendTableWrap');
    el.dashboardTrendTableBody = document.getElementById('dashboardTrendTableBody');
    el.tempChartFallback = document.getElementById('tempChartFallback');

    el.dashboardAlertsMeta = document.getElementById('dashboardAlertsMeta');
    el.dashboardLocalAlertNotice = document.getElementById('dashboardLocalAlertNotice');
    el.dashboardAlertsList = document.getElementById('dashboardAlertsList');
    el.sidebarAlertBadge = document.getElementById('sidebarAlertBadge');

    el.resetMapBtn = document.getElementById('resetMapBtn');
    el.fitAlertsMapBtn = document.getElementById('fitAlertsMapBtn');
    el.mapFallbackMsg = document.getElementById('mapFallbackMsg');

    el.tabHourlyBtn = document.getElementById('tabHourlyBtn');
    el.tabDailyBtn = document.getElementById('tabDailyBtn');
    el.panelHourly = document.getElementById('panelHourly');
    el.panelDaily = document.getElementById('panelDaily');
    el.toggleHourlyTableBtn = document.getElementById('toggleHourlyTableBtn');
    el.hourlyTableWrap = document.getElementById('hourlyTableWrap');
    el.hourlyForecastTableBody = document.getElementById('hourlyForecastTableBody');
    el.toggleDailyTableBtn = document.getElementById('toggleDailyTableBtn');
    el.dailyCardsWrap = document.getElementById('dailyCardsWrap');

    el.alertsFeedMeta = document.getElementById('alertsFeedMeta');
    el.refreshAlertsOnlyBtn = document.getElementById('refreshAlertsOnlyBtn');
    el.alertsFilterInput = document.getElementById('alertsFilterInput');
    el.alertsNearToggle = document.getElementById('alertsNearToggle');
    el.fullAlertsList = document.getElementById('fullAlertsList');

    el.locationsSearchForm = document.getElementById('locationsSearchForm');
    el.locationsSearchInput = document.getElementById('locationsSearchInput');
    el.locationsSearchResults = document.getElementById('locationsSearchResults');
    el.locationsGeolocateBtn = document.getElementById('locationsGeolocateBtn');
    el.presetLocationsRow = document.getElementById('presetLocationsRow');
    el.favoritesList = document.getElementById('favoritesList');
    el.recentSearchesList = document.getElementById('recentSearchesList');
    el.sidebarFavoritesList = document.getElementById('sidebarFavoritesList');
    el.autoRefreshMeta = document.getElementById('autoRefreshMeta');

    el.refreshIntervalSelect = document.getElementById('refreshIntervalSelect');
    el.clearCacheBtn = document.getElementById('clearCacheBtn');
    el.resetSettingsBtn = document.getElementById('resetSettingsBtn');
    el.cacheInfoText = document.getElementById('cacheInfoText');
  }

  function loadPersistedState() {
    const savedSettings = readStorage(STORAGE_KEYS.SETTINGS, null);
    if (savedSettings && typeof savedSettings === 'object') {
      state.settings = {
        unit: savedSettings.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius',
        refreshMinutes: [0, 1, 5, 15, 30].includes(Number(savedSettings.refreshMinutes))
          ? Number(savedSettings.refreshMinutes)
          : 15,
        theme: savedSettings.theme === 'dark' ? 'dark' : 'light'
      };
    }

    const savedLoc = readStorage(STORAGE_KEYS.LOCATION, null);
    if (savedLoc && typeof savedLoc.latitude === 'number' && typeof savedLoc.longitude === 'number') {
      state.location = savedLoc;
    }

    const savedFavs = readStorage(STORAGE_KEYS.FAVORITES, null);
    if (Array.isArray(savedFavs)) {
      state.favorites = savedFavs;
    } else {
      state.favorites = [DEFAULT_LOCATION];
      writeStorage(STORAGE_KEYS.FAVORITES, state.favorites);
    }

    const savedRecent = readStorage(STORAGE_KEYS.RECENT, []);
    state.recent = Array.isArray(savedRecent) ? savedRecent : [];

    const savedCapCache = readStorage(STORAGE_KEYS.CAP_DETAIL_CACHE, {});
    state.capDetailCache = savedCapCache && typeof savedCapCache === 'object' ? savedCapCache : {};
  }

  function showBanner(message, variant) {
    if (!message) {
      el.statusBanner.hidden = true;
      el.statusBanner.textContent = '';
      el.statusBanner.className = 'status-banner';
      return;
    }
    el.statusBanner.textContent = message;
    el.statusBanner.className = `status-banner ${variant === 'error' ? 'is-error' : variant === 'info' ? 'is-info' : ''}`;
    el.statusBanner.hidden = false;
  }

  function showToast(message, variant) {
    if (!el.toastNotice || !message) {
      return;
    }
    if (state.toastTimerId) {
      global.clearTimeout(state.toastTimerId);
    }
    el.toastNotice.textContent = message;
    el.toastNotice.className = `toast-notice${variant === 'warn' ? ' is-warn' : ''}`;
    el.toastNotice.hidden = false;
    state.toastTimerId = global.setTimeout(() => {
      el.toastNotice.hidden = true;
    }, 2800);
  }

  function updateConnectionStatusUI() {
    const isOffline = !navigator.onLine || state.weatherIsOffline;
    if (isOffline) {
      el.statusBadge.classList.remove('status-live');
      el.statusBadge.classList.add('status-offline');
      el.statusBadgeText.textContent = 'OFFLINE';
    } else {
      el.statusBadge.classList.remove('status-offline');
      el.statusBadge.classList.add('status-live');
      el.statusBadgeText.textContent = 'LIVE';
    }
  }

  function applyThemeUI() {
    const isDark = state.settings.theme === 'dark';
    el.body.classList.toggle('dark-mode', isDark);
    el.themeToggleBtn.setAttribute(
      'aria-label',
      isDark ? 'Switch to light theme' : 'Switch to dark theme'
    );
    el.themeIconSun.toggleAttribute('hidden', !isDark);
    el.themeIconMoon.toggleAttribute('hidden', isDark);

    document.querySelectorAll('[data-setting-theme]').forEach((btn) => {
      const active = btn.getAttribute('data-setting-theme') === state.settings.theme;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function applySettingsUI() {
    const isFahrenheit = state.settings.unit === 'fahrenheit';
    el.quickUnitLabel.textContent = isFahrenheit ? '°F' : '°C';
    el.quickUnitBtn.setAttribute(
      'aria-label',
      isFahrenheit ? 'Unit Fahrenheit, switch to Celsius' : 'Unit Celsius, switch to Fahrenheit'
    );

    document.querySelectorAll('[data-setting-unit]').forEach((btn) => {
      const active = btn.getAttribute('data-setting-unit') === state.settings.unit;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    el.refreshIntervalSelect.value = String(state.settings.refreshMinutes);
    el.autoRefreshMeta.textContent =
      state.settings.refreshMinutes === 0
        ? 'Auto-refresh: Manual only'
        : `Auto-refresh: Every ${state.settings.refreshMinutes} min`;

    applyThemeUI();
  }

  function isLocationFavorited(loc) {
    const key = getLocationKey(loc);
    return state.favorites.some((item) => getLocationKey(item) === key);
  }

  function renderQuickCityStrip() {
    if (!el.quickCityStrip) {
      return;
    }
    el.quickCityStrip.textContent = '';
    const label = document.createElement('span');
    label.className = 'quick-strip-label';
    label.textContent = 'Quick cities:';
    el.quickCityStrip.appendChild(label);

    const seen = new Set();
    const quickList = [];
    [...state.favorites, ...PRESET_LOCATIONS].forEach((loc) => {
      const key = getLocationKey(loc);
      if (!seen.has(key) && quickList.length < 6) {
        seen.add(key);
        quickList.push(loc);
      }
    });

    const activeKey = getLocationKey(state.location);
    quickList.forEach((loc) => {
      const key = getLocationKey(loc);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `quick-city-pill${key === activeKey ? ' is-active' : ''}`;
      btn.textContent = loc.name;
      btn.setAttribute('aria-pressed', key === activeKey ? 'true' : 'false');
      btn.addEventListener('click', () => {
        if (key !== activeKey) {
          selectLocation(loc, { skipRecent: true });
        }
      });
      el.quickCityStrip.appendChild(btn);
    });

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'quick-city-pill quick-city-more';
    moreBtn.textContent = '+ Other city';
    moreBtn.addEventListener('click', () => {
      setActiveView('locations');
      global.setTimeout(() => {
        if (el.locationsSearchInput) {
          el.locationsSearchInput.focus();
        }
      }, 60);
    });
    el.quickCityStrip.appendChild(moreBtn);
  }

  function renderLocationBar() {
    el.currentLocationName.textContent = formatLocationLabel(state.location);
    const tzLabel =
      state.weather && state.weather.timezone
        ? state.weather.timezone.replace(/_/g, ' ')
        : state.location.timezone && state.location.timezone !== 'auto'
          ? state.location.timezone.replace(/_/g, ' ')
          : '';
    el.currentLocationMeta.textContent = tzLabel
      ? `Local time (${tzLabel})`
      : 'Local weather report';

    const isFav = isLocationFavorited(state.location);
    el.toggleFavoriteBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
    el.toggleFavoriteBtn.setAttribute(
      'aria-label',
      isFav ? 'Remove city from saved list' : 'Save city to quick list'
    );

    if (state.weather && state.weather.current && state.weather.current.time) {
      const timeStr = state.weather.current.time.slice(11, 16);
      const dateStr = state.weather.current.time.slice(0, 10);
      const suffix = !navigator.onLine || state.weatherIsOffline ? ' (Saved offline)' : '';
      el.lastUpdatedText.textContent = `Updated ${dateStr} at ${timeStr}${suffix}`;
    } else {
      el.lastUpdatedText.textContent = 'Updated: Waiting for connection';
    }

    renderQuickCityStrip();
  }

  function getUpcomingHourlySlice(count) {
    if (!state.weather || !Array.isArray(state.weather.hourly)) {
      return [];
    }
    const hourly = state.weather.hourly;
    const currentPrefix =
      state.weather.current && state.weather.current.time
        ? `${state.weather.current.time.slice(0, 13)}:00`
        : '';

    let startIndex = 0;
    if (currentPrefix) {
      const foundIdx = hourly.findIndex((item) => item.time >= currentPrefix);
      if (foundIdx !== -1) {
        startIndex = foundIdx;
      }
    }
    return hourly.slice(startIndex, startIndex + count);
  }

  function getHumidityComfortLabel(humidity) {
    if (typeof humidity !== 'number' || Number.isNaN(humidity)) {
      return 'Air moisture level';
    }
    if (humidity >= 80) {
      return 'Very humid (sticky air)';
    }
    if (humidity >= 55) {
      return 'Slightly humid, pleasant';
    }
    if (humidity >= 35) {
      return 'Comfortable air';
    }
    return 'Dry air';
  }

  function renderWeatherAdviceCard() {
    if (!el.weatherAdviceCard) {
      return;
    }
    const api = SkyPulse.api;
    const unit = state.settings.unit;
    const allAlerts = state.alertsData.alerts || [];
    const nearbyAlerts = allAlerts.filter((a) => isAlertNearLocation(a, state.location));

    el.weatherAdviceCard.classList.remove('is-alert', 'is-rain', 'is-clear');
    el.adviceTipsList.textContent = '';

    if (!state.weather || !state.weather.current) {
      el.adviceMainIcon.textContent = '🌤️';
      el.adviceHeadline.textContent = `Checking weather for ${state.location.name}...`;
      el.adviceSubline.textContent = 'Simple daily recommendations will appear as soon as data loads.';
      el.adviceActionBtn.hidden = true;
      return;
    }

    const cur = state.weather.current;
    const next12 = getUpcomingHourlySlice(12);
    const maxRainProb = next12.length
      ? Math.max(...next12.map((item) => item.precipitationProbability || 0))
      : 0;
    const isRainingNow = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(
      cur.weatherCode
    );

    if (nearbyAlerts.length > 0) {
      el.weatherAdviceCard.classList.add('is-alert');
      el.adviceMainIcon.textContent = '⚠️';
      el.adviceHeadline.textContent = `Weather warning active near ${state.location.name}`;
      el.adviceSubline.textContent = `${nearbyAlerts[0].title} — stay indoors or use caution if traveling.`;
      el.adviceActionBtn.hidden = false;
      el.adviceActionBtn.textContent = 'Read Warning';
      el.adviceActionBtn.onclick = () => {
        state.expandedAlertIds[nearbyAlerts[0].id] = true;
        renderAlertsUI();
        const alertsPanel = document.querySelector('.panel-alerts');
        if (alertsPanel) {
          alertsPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      };
    } else if (isRainingNow || maxRainProb >= 60) {
      el.weatherAdviceCard.classList.add('is-rain');
      el.adviceMainIcon.textContent = '☔';
      el.adviceHeadline.textContent = 'Bring an umbrella or raincoat';
      el.adviceSubline.textContent = isRainingNow
        ? `It is currently raining in ${state.location.name}, with up to ${maxRainProb}% rain chance ahead.`
        : `Rain is likely in the next 12 hours (up to ${maxRainProb}% chance).`;
      el.adviceActionBtn.hidden = true;
    } else if (maxRainProb >= 30) {
      el.weatherAdviceCard.classList.add('is-rain');
      el.adviceMainIcon.textContent = '🌦️';
      el.adviceHeadline.textContent = 'Keep a light umbrella handy';
      el.adviceSubline.textContent = `Moderate chance of passing rain (up to ${maxRainProb}%) over the next 12 hours.`;
      el.adviceActionBtn.hidden = true;
    } else {
      el.weatherAdviceCard.classList.add('is-clear');
      el.adviceMainIcon.textContent = cur.isDay === 0 ? '🌙' : '☀️';
      el.adviceHeadline.textContent = 'Good conditions for going outside';
      el.adviceSubline.textContent = `Low rain risk (${maxRainProb}% peak) for the next 12 hours in ${state.location.name}.`;
      el.adviceActionBtn.hidden = true;
    }

    const tips = [];
    if (maxRainProb >= 60) {
      tips.push(`☂️ Rain likely: up to ${maxRainProb}% chance in next 12h`);
    } else if (maxRainProb >= 30) {
      tips.push(`🌦️ Possible showers: ${maxRainProb}% peak chance`);
    } else {
      tips.push(`☀️ Dry window ahead: ${maxRainProb}% peak rain chance`);
    }

    const feelsLikeText = api.formatTemp(cur.apparentTemperature, unit, 0);
    if (typeof cur.apparentTemperature === 'number' && cur.apparentTemperature >= 30) {
      const feelDesc =
        typeof cur.relativeHumidity === 'number' && cur.relativeHumidity >= 75
          ? 'Feels warm & humid'
          : 'Feels warm';
      tips.push(`💧 ${feelDesc} (${feelsLikeText}) — stay hydrated`);
    } else if (typeof cur.apparentTemperature === 'number' && cur.apparentTemperature <= 18) {
      tips.push(`🧥 Feels cool (${feelsLikeText}) — light jacket recommended`);
    } else {
      tips.push(`😊 Comfortable feel (${feelsLikeText})`);
    }

    if (nearbyAlerts.length > 0) {
      tips.push(`🚨 ${nearbyAlerts.length} active BMKG warning near ${state.location.name}`);
    } else {
      tips.push(`✅ No active BMKG warnings in ${state.location.name}`);
    }

    tips.forEach((tipText) => {
      const li = document.createElement('li');
      li.className = 'advice-tip-pill';
      li.textContent = tipText;
      el.adviceTipsList.appendChild(li);
    });
  }

  function renderCurrentConditions() {
    const api = SkyPulse.api;
    const unit = state.settings.unit;

    if (!state.weather || !state.weather.current) {
      el.currentTemp.textContent = unit === 'fahrenheit' ? '--°F' : '--°C';
      el.currentConditionIcon.textContent = '⛅';
      el.currentConditionText.textContent = 'Weather unavailable right now';
      el.currentApparent.textContent = 'Feels like --';
      el.currentDayNight.textContent = '--';
      el.currentHumidity.textContent = '--%';
      el.humidityComfortText.textContent = 'Air moisture level';
      el.currentWind.textContent = unit === 'fahrenheit' ? '-- mph' : '-- km/h';
      el.currentWindStrength.textContent = 'Wind speed';
      el.currentWindDir.textContent = 'Wind direction';
      renderWeatherAdviceCard();
      return;
    }

    const cur = state.weather.current;
    const wmo = api.getWeatherInfo(cur.weatherCode, cur.isDay);

    el.currentTemp.textContent = api.formatTemp(cur.temperature, unit, 1);
    el.currentConditionIcon.textContent = wmo.icon;
    el.currentConditionText.textContent = wmo.label;
    el.currentApparent.textContent = `Feels like ${api.formatTemp(cur.apparentTemperature, unit, 1)}`;
    el.currentDayNight.textContent = cur.isDay === 0 ? 'Night' : 'Day';
    el.currentHumidity.textContent =
      typeof cur.relativeHumidity === 'number' ? `${Math.round(cur.relativeHumidity)}%` : '--%';
    el.humidityComfortText.textContent = getHumidityComfortLabel(cur.relativeHumidity);
    el.currentWind.textContent = api.formatWind(cur.windSpeed, unit);
    el.currentWindStrength.textContent = api.windStrengthLabel(cur.windSpeed);
    el.currentWindDir.textContent = api.windDirectionLabel(cur.windDirection);
    renderWeatherAdviceCard();
  }

  function renderTrendSection() {
    const api = SkyPulse.api;
    const charts = SkyPulse.charts;
    const unit = state.settings.unit;
    const isDark = state.settings.theme === 'dark';
    const slice = getUpcomingHourlySlice(state.trendHours);

    el.dashboardTrendTableBody.textContent = '';

    if (slice.length === 0) {
      el.trendChartSummary.textContent = 'No hourly trend data available';
      charts.destroyChart('tempChart');
      return;
    }

    const temps = slice
      .map((item) => api.toDisplayTemp(item.temperature, unit))
      .filter((val) => val !== null);
    const minT = temps.length ? Math.min(...temps).toFixed(1) : '--';
    const maxT = temps.length ? Math.max(...temps).toFixed(1) : '--';
    const unitSuffix = unit === 'fahrenheit' ? '°F' : '°C';
    const maxRain = Math.max(...slice.map((item) => item.precipitationProbability || 0));

    el.trendChartSummary.textContent = `Next ${state.trendHours} hours: ${minT}${unitSuffix} to ${maxT}${unitSuffix} • Peak rain chance ${maxRain}%`;

    const rendered = charts.renderHourlyComboChart('tempChart', slice, unit, isDark, false);
    el.tempChartFallback.hidden = rendered;

    const fragment = document.createDocumentFragment();
    slice.forEach((item) => {
      const tr = document.createElement('tr');
      const info = api.getWeatherInfo(item.weatherCode, 1);

      const tdTime = document.createElement('td');
      tdTime.textContent = item.time ? item.time.slice(11, 16) : '--';

      const tdCond = document.createElement('td');
      tdCond.textContent = `${info.icon} ${info.label}`;

      const tdTemp = document.createElement('td');
      tdTemp.textContent = api.formatTemp(item.temperature, unit, 1);

      const tdProb = document.createElement('td');
      tdProb.textContent = `${Math.round(item.precipitationProbability || 0)}%`;

      const tdPrecip = document.createElement('td');
      tdPrecip.textContent = `${Number(item.precipitation || 0).toFixed(1)} mm`;

      tr.append(tdTime, tdCond, tdTemp, tdProb, tdPrecip);
      fragment.appendChild(tr);
    });
    el.dashboardTrendTableBody.appendChild(fragment);
  }

  function renderForecastView() {
    if (state.activeView !== 'forecast') {
      return;
    }
    const api = SkyPulse.api;
    const charts = SkyPulse.charts;
    const unit = state.settings.unit;
    const isDark = state.settings.theme === 'dark';

    if (state.forecastTab === 'hourly') {
      const slice = getUpcomingHourlySlice(48);
      el.hourlyForecastTableBody.textContent = '';

      if (slice.length > 0) {
        charts.renderHourlyComboChart('hourlyForecastChart', slice, unit, isDark, true);
        const fragment = document.createDocumentFragment();
        slice.forEach((item) => {
          const tr = document.createElement('tr');
          const info = api.getWeatherInfo(item.weatherCode, 1);

          const tdTime = document.createElement('td');
          tdTime.textContent = item.time ? item.time.replace('T', ' ') : '--';

          const tdCond = document.createElement('td');
          tdCond.textContent = `${info.icon} ${info.label}`;

          const tdTemp = document.createElement('td');
          tdTemp.textContent = api.formatTemp(item.temperature, unit, 1);

          const tdProb = document.createElement('td');
          tdProb.textContent = `${Math.round(item.precipitationProbability || 0)}%`;

          const tdRain = document.createElement('td');
          tdRain.textContent = `${Number(item.precipitation || 0).toFixed(1)} mm`;

          tr.append(tdTime, tdCond, tdTemp, tdProb, tdRain);
          fragment.appendChild(tr);
        });
        el.hourlyForecastTableBody.appendChild(fragment);
      } else {
        charts.destroyChart('hourlyForecastChart');
      }
      return;
    }

    const daily = state.weather && Array.isArray(state.weather.daily) ? state.weather.daily : [];
    el.dailyCardsWrap.textContent = '';
    if (daily.length > 0) {
      charts.renderDailyChart('dailyForecastChart', daily, unit, isDark);
      const fragment = document.createDocumentFragment();
      daily.forEach((day) => {
        const card = document.createElement('article');
        card.className = 'daily-card';

        const parsedDate = new Date(`${day.date}T12:00:00`);
        const dayEl = document.createElement('div');
        dayEl.className = 'daily-card-day';
        dayEl.textContent = Number.isNaN(parsedDate.getTime())
          ? day.date
          : parsedDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

        const info = api.getWeatherInfo(day.weatherCode, 1);
        const condEl = document.createElement('div');
        condEl.className = 'daily-card-cond';
        condEl.textContent = `${info.icon} ${info.label}`;

        const tempsEl = document.createElement('div');
        tempsEl.className = 'daily-card-temps';
        const hiEl = document.createElement('span');
        hiEl.className = 'daily-high';
        hiEl.textContent = api.formatTemp(day.tempMax, unit, 1);
        const loEl = document.createElement('span');
        loEl.className = 'daily-low';
        loEl.textContent = `/ ${api.formatTemp(day.tempMin, unit, 1)}`;
        tempsEl.append(hiEl, loEl);

        const rainEl = document.createElement('div');
        rainEl.className = 'daily-rain';
        rainEl.textContent = `Rain: ${Math.round(day.precipitationProbMax || 0)}% (${Number(day.precipitationSum || 0).toFixed(1)}\u00A0mm)`;

        card.append(dayEl, condEl, tempsEl, rainEl);
        fragment.appendChild(card);
      });
      el.dailyCardsWrap.appendChild(fragment);
    } else {
      charts.destroyChart('dailyForecastChart');
    }
  }

  function isAlertNearLocation(alert, location) {
    if (!alert || !location) {
      return false;
    }
    const haystack = [
      alert.title,
      alert.description,
      alert.detail && alert.detail.areaDesc,
      alert.detail && alert.detail.headline
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const tokens = [location.name, location.admin1]
      .filter((token) => token && token.length >= 4)
      .map((token) => token.toLowerCase());

    return tokens.some((token) => haystack.includes(token));
  }

  function formatAlertTimeRange(alert) {
    if (alert.detail && (alert.detail.effective || alert.detail.expires)) {
      const eff = alert.detail.effective ? alert.detail.effective.slice(11, 16) : '';
      const exp = alert.detail.expires ? alert.detail.expires.slice(11, 16) : '';
      if (eff && exp) {
        return `Active ${eff} – ${exp}`;
      }
    }
    return alert.pubDate ? `Issued: ${alert.pubDate}` : 'Active BMKG Warning';
  }

  async function toggleAlertExpansion(alert) {
    const currentlyExpanded = Boolean(state.expandedAlertIds[alert.id]);
    state.expandedAlertIds[alert.id] = !currentlyExpanded;
    renderAlertsUI();

    if (!currentlyExpanded && alert.link && !alert.detail && navigator.onLine) {
      try {
        const detail = await SkyPulse.api.fetchBmkgAlertDetail(alert.link);
        alert.detail = detail;
        state.capDetailCache[alert.link] = detail;
        persistCapDetailCache();
        SkyPulse.map.renderAlertPolygons(state.alertsData.alerts);
        renderAlertsUI();
      } catch (_) {
        // Keep RSS summary visible even if CAP detail fetch fails.
      }
    }
  }

  function createAlertListItem(alert) {
    const li = document.createElement('li');
    const isExpanded = Boolean(state.expandedAlertIds[alert.id]);
    const isUrgent =
      alert.detail &&
      (alert.detail.urgency === 'Immediate' ||
        alert.detail.severity === 'Severe' ||
        alert.detail.severity === 'Extreme');
    const isNearby = isAlertNearLocation(alert, state.location);

    li.className = 'alert-item';
    if (isUrgent) {
      li.classList.add('is-urgent');
    }
    if (isNearby) {
      li.classList.add('is-nearby');
    }

    const summaryBtn = document.createElement('button');
    summaryBtn.type = 'button';
    summaryBtn.className = 'alert-summary-btn';
    summaryBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');

    const titleWrap = document.createElement('div');
    titleWrap.className = 'alert-title-wrap';

    const glyph = document.createElement('span');
    glyph.className = 'alert-warn-glyph';
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = '⚠';

    const textBlock = document.createElement('div');
    const titleEl = document.createElement('div');
    titleEl.className = 'alert-title';
    titleEl.textContent = alert.title;

    const metaLine = document.createElement('div');
    metaLine.className = 'alert-meta-line';

    const timeSpan = document.createElement('span');
    timeSpan.textContent = formatAlertTimeRange(alert);
    metaLine.appendChild(timeSpan);

    if (alert.detail && alert.detail.severity) {
      const sevPill = document.createElement('span');
      sevPill.className = 'alert-pill';
      sevPill.textContent = alert.detail.severity;
      metaLine.appendChild(sevPill);
    }

    if (isNearby) {
      const nearPill = document.createElement('span');
      nearPill.className = 'alert-pill';
      nearPill.textContent = `Near ${state.location.name}`;
      metaLine.appendChild(nearPill);
    }

    textBlock.append(titleEl, metaLine);
    titleWrap.append(glyph, textBlock);

    const chevron = document.createElement('span');
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = isExpanded ? '▲' : '▼';

    summaryBtn.append(titleWrap, chevron);
    summaryBtn.addEventListener('click', () => {
      toggleAlertExpansion(alert);
    });

    li.appendChild(summaryBtn);

    if (isExpanded) {
      const details = document.createElement('div');
      details.className = 'alert-details';

      const descText =
        (alert.detail && alert.detail.description) ||
        alert.description ||
        'No detailed description provided.';
      const descP = document.createElement('p');
      descP.className = 'alert-description';
      descP.textContent = descText;
      details.appendChild(descP);

      if (alert.detail && alert.detail.areaDesc) {
        const areaP = document.createElement('p');
        areaP.className = 'stat-meta';
        areaP.textContent = `Province / Region: ${alert.detail.areaDesc}`;
        details.appendChild(areaP);
      }

      const actions = document.createElement('div');
      actions.className = 'alert-detail-actions';

      if (
        alert.detail &&
        Array.isArray(alert.detail.polygons) &&
        alert.detail.polygons.length > 0
      ) {
        const mapBtn = document.createElement('button');
        mapBtn.type = 'button';
        mapBtn.className = 'btn btn-primary btn-sm';
        mapBtn.textContent = 'Show Area on Map';
        mapBtn.addEventListener('click', () => {
          setActiveView('dashboard');
          global.setTimeout(() => {
            SkyPulse.map.focusAlert(alert.id);
            const mapEl = document.getElementById('map');
            if (mapEl) {
              mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }, 120);
        });
        actions.appendChild(mapBtn);
      }

      const safeCapUrl = SkyPulse.api.safeHttpsUrl(alert.link, 'bmkg.go.id');
      if (safeCapUrl) {
        const capLink = document.createElement('a');
        capLink.className = 'btn btn-outline btn-sm';
        capLink.href = safeCapUrl;
        capLink.target = '_blank';
        capLink.rel = 'noopener noreferrer';
        capLink.textContent = 'Official BMKG Notice';
        actions.appendChild(capLink);
      }

      details.appendChild(actions);
      li.appendChild(details);
    }

    return li;
  }

  function renderAlertsList(container, alerts, emptyMessage) {
    container.textContent = '';
    if (!alerts || alerts.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'empty-state';
      emptyLi.textContent = emptyMessage;
      container.appendChild(emptyLi);
      return;
    }

    const fragment = document.createDocumentFragment();
    alerts.forEach((alert) => {
      fragment.appendChild(createAlertListItem(alert));
    });
    container.appendChild(fragment);
  }

  function renderAlertsUI() {
    const allAlerts = state.alertsData.alerts || [];
    const sorted = [...allAlerts].sort((a, b) => {
      const aNear = isAlertNearLocation(a, state.location) ? 1 : 0;
      const bNear = isAlertNearLocation(b, state.location) ? 1 : 0;
      return bNear - aNear;
    });

    const nearbyCount = sorted.filter((a) => isAlertNearLocation(a, state.location)).length;
    el.currentAlertCount.textContent = `${nearbyCount} Nearby`;
    if (allAlerts.length === 0) {
      el.currentAlertStatus.textContent = 'No weather warnings across Indonesia';
    } else if (nearbyCount > 0) {
      el.currentAlertStatus.textContent = `${nearbyCount} active near ${state.location.name} (${allAlerts.length} total nationwide)`;
    } else {
      el.currentAlertStatus.textContent = `Clear in ${state.location.name} (${allAlerts.length} in other regions)`;
    }

    if (el.dashboardLocalAlertNotice) {
      if (allAlerts.length === 0) {
        el.dashboardLocalAlertNotice.hidden = true;
      } else if (nearbyCount > 0) {
        el.dashboardLocalAlertNotice.hidden = false;
        el.dashboardLocalAlertNotice.className = 'local-alert-notice is-warning';
        el.dashboardLocalAlertNotice.textContent = `⚠️ ${nearbyCount} warning(s) near ${state.location.name} — tap an item below to read safety advice.`;
      } else {
        el.dashboardLocalAlertNotice.hidden = false;
        el.dashboardLocalAlertNotice.className = 'local-alert-notice is-safe';
        el.dashboardLocalAlertNotice.textContent = `✅ No warnings for ${state.location.name}. Showing ${allAlerts.length} warning(s) in other Indonesian regions.`;
      }
    }

    if (allAlerts.length > 0) {
      el.sidebarAlertBadge.textContent = String(allAlerts.length);
      el.sidebarAlertBadge.hidden = false;
    } else {
      el.sidebarAlertBadge.hidden = true;
    }

    const dashSub = state.alertsIsOffline
      ? 'Saved BMKG warnings (Offline)'
      : 'Official early warnings from BMKG';
    el.dashboardAlertsMeta.textContent = dashSub;
    el.alertsFeedMeta.textContent = `${allAlerts.length} active warning(s) nationwide • ${nearbyCount} near ${state.location.name}`;

    renderAlertsList(
      el.dashboardAlertsList,
      sorted.slice(0, 6),
      'No active warnings right now'
    );

    const query = state.alertsFilter.trim().toLowerCase();
    const filtered = sorted.filter((alert) => {
      if (state.alertsNearOnly && !isAlertNearLocation(alert, state.location)) {
        return false;
      }
      if (!query) {
        return true;
      }
      const haystack = [
        alert.title,
        alert.description,
        alert.detail && alert.detail.areaDesc,
        alert.detail && alert.detail.description
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });

    renderAlertsList(
      el.fullAlertsList,
      filtered,
      state.alertsNearOnly
        ? `No active BMKG warnings near ${state.location.name}`
        : query
          ? 'No warnings match your search'
          : 'No active weather warnings right now'
    );
    renderWeatherAdviceCard();
  }

  function renderFavoritesAndRecent() {
    el.sidebarFavoritesList.textContent = '';
    el.favoritesList.textContent = '';
    el.recentSearchesList.textContent = '';

    const activeKey = getLocationKey(state.location);

    if (state.favorites.length === 0) {
      const emptySidebar = document.createElement('li');
      emptySidebar.className = 'sidebar-meta';
      emptySidebar.textContent = 'No saved locations yet.';
      el.sidebarFavoritesList.appendChild(emptySidebar);

      const emptyFull = document.createElement('li');
      emptyFull.className = 'empty-state';
      emptyFull.textContent = 'No favorite locations saved yet. Click the star icon or search above to save one.';
      el.favoritesList.appendChild(emptyFull);
    } else {
      state.favorites.forEach((loc) => {
        const key = getLocationKey(loc);

        const sideLi = document.createElement('li');
        const sideBtn = document.createElement('button');
        sideBtn.type = 'button';
        sideBtn.className = `sidebar-fav-btn${key === activeKey ? ' is-current' : ''}`;
        const nameSpan = document.createElement('span');
        nameSpan.textContent = loc.name;
        const countrySpan = document.createElement('span');
        countrySpan.className = 'sidebar-meta';
        countrySpan.textContent = loc.countryCode || loc.country || '';
        sideBtn.append(nameSpan, countrySpan);
        sideBtn.addEventListener('click', () => {
          closeMobileSidebar();
          selectLocation(loc);
          setActiveView('dashboard');
          showToast(`Switched to ${loc.name}`);
        });
        sideLi.appendChild(sideBtn);
        el.sidebarFavoritesList.appendChild(sideLi);

        const fullLi = document.createElement('li');
        fullLi.className = 'location-item-row';
        const infoDiv = document.createElement('div');
        const titleDiv = document.createElement('div');
        titleDiv.className = 'search-result-main';
        titleDiv.textContent = formatLocationLabel(loc);
        const subDiv = document.createElement('span');
        subDiv.className = 'search-result-sub';
        subDiv.textContent = `Lat ${Number(loc.latitude).toFixed(2)}, Lon ${Number(loc.longitude).toFixed(2)}`;
        infoDiv.append(titleDiv, subDiv);

        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'location-item-actions';

        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'btn btn-primary btn-sm';
        loadBtn.textContent = key === activeKey ? 'Active' : 'Open';
        loadBtn.addEventListener('click', () => {
          selectLocation(loc);
          setActiveView('dashboard');
        });

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn btn-outline btn-sm';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', () => {
          removeFavorite(loc);
        });

        actionsDiv.append(loadBtn, removeBtn);
        fullLi.append(infoDiv, actionsDiv);
        el.favoritesList.appendChild(fullLi);
      });
    }

    if (state.recent.length === 0) {
      const emptyRecent = document.createElement('li');
      emptyRecent.className = 'empty-state';
      emptyRecent.textContent = 'Your recent location searches will appear here.';
      el.recentSearchesList.appendChild(emptyRecent);
    } else {
      state.recent.forEach((loc) => {
        const li = document.createElement('li');
        li.className = 'location-item-row';

        const info = document.createElement('div');
        const main = document.createElement('div');
        main.className = 'search-result-main';
        main.textContent = formatLocationLabel(loc);
        info.appendChild(main);

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.className = 'btn btn-outline btn-sm';
        openBtn.textContent = 'View';
        openBtn.addEventListener('click', () => {
          selectLocation(loc);
          setActiveView('dashboard');
        });

        li.append(info, openBtn);
        el.recentSearchesList.appendChild(li);
      });
    }
  }

  function renderPresetLocations() {
    el.presetLocationsRow.textContent = '';
    PRESET_LOCATIONS.forEach((loc) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'preset-chip';
      chip.textContent = `${loc.name}${loc.countryCode ? ` (${loc.countryCode})` : ''}`;
      chip.addEventListener('click', () => {
        selectLocation(loc);
        setActiveView('dashboard');
      });
      el.presetLocationsRow.appendChild(chip);
    });
  }

  function renderAllWeatherViews() {
    updateConnectionStatusUI();
    renderLocationBar();
    renderCurrentConditions();
    renderTrendSection();
    renderForecastView();
    renderAlertsUI();
  }

  function addRecentSearch(loc) {
    const key = getLocationKey(loc);
    state.recent = [loc, ...state.recent.filter((item) => getLocationKey(item) !== key)].slice(0, 6);
    writeStorage(STORAGE_KEYS.RECENT, state.recent);
    renderFavoritesAndRecent();
  }

  function toggleFavorite(loc) {
    const key = getLocationKey(loc);
    const wasFav = isLocationFavorited(loc);
    if (wasFav) {
      state.favorites = state.favorites.filter((item) => getLocationKey(item) !== key);
    } else {
      state.favorites = [loc, ...state.favorites];
    }
    writeStorage(STORAGE_KEYS.FAVORITES, state.favorites);
    renderLocationBar();
    renderFavoritesAndRecent();
    showToast(
      wasFav ? `Removed ${loc.name} from saved cities` : `Saved ${loc.name} to quick list`
    );
  }

  function removeFavorite(loc) {
    const key = getLocationKey(loc);
    state.favorites = state.favorites.filter((item) => getLocationKey(item) !== key);
    writeStorage(STORAGE_KEYS.FAVORITES, state.favorites);
    renderLocationBar();
    renderFavoritesAndRecent();
    showToast(`Removed ${loc.name} from saved cities`);
  }

  function persistWeatherCache(loc, weather) {
    const cache = readStorage(STORAGE_KEYS.WEATHER_CACHE, {});
    const key = getLocationKey(loc);
    cache[key] = weather;
    const keys = Object.keys(cache);
    if (keys.length > 5) {
      delete cache[keys[0]];
    }
    writeStorage(STORAGE_KEYS.WEATHER_CACHE, cache);
  }

  function persistCapDetailCache() {
    const entries = Object.entries(state.capDetailCache);
    if (entries.length > 40) {
      const trimmed = Object.fromEntries(entries.slice(entries.length - 40));
      state.capDetailCache = trimmed;
    }
    writeStorage(STORAGE_KEYS.CAP_DETAIL_CACHE, state.capDetailCache);
  }

  async function refreshWeatherData() {
    const loc = state.location;
    const cacheKey = getLocationKey(loc);
    const cache = readStorage(STORAGE_KEYS.WEATHER_CACHE, {});

    if (!navigator.onLine) {
      if (cache[cacheKey]) {
        state.weather = cache[cacheKey];
        state.weatherIsOffline = true;
        showBanner(
          `Offline mode — displaying cached weather snapshot for ${loc.name}.`,
          'warn'
        );
      } else {
        state.weather = null;
        state.weatherIsOffline = true;
        showBanner('No connection — unable to load weather for this location.', 'error');
      }
      renderAllWeatherViews();
      return;
    }

    try {
      const weather = await SkyPulse.api.fetchWeather(loc.latitude, loc.longitude);
      state.weather = weather;
      state.weatherIsOffline = false;
      if (
        (!loc.timezone || loc.timezone === 'auto') &&
        weather.timezone
      ) {
        state.location.timezone = weather.timezone;
        writeStorage(STORAGE_KEYS.LOCATION, state.location);
      }
      persistWeatherCache(loc, weather);
      showBanner('', '');
    } catch (_) {
      if (cache[cacheKey]) {
        state.weather = cache[cacheKey];
        state.weatherIsOffline = true;
        showBanner(
          `Live weather fetch failed — showing cached data for ${loc.name} (Offline fallback).`,
          'warn'
        );
      } else {
        state.weather = null;
        state.weatherIsOffline = true;
        showBanner('Unable to load weather data from Open-Meteo. Check your connection and retry.', 'error');
      }
    }

    renderAllWeatherViews();
  }

  async function refreshAlertsData(options) {
    const cachedAlerts = readStorage(STORAGE_KEYS.ALERTS_CACHE, null);

    if (!navigator.onLine) {
      if (cachedAlerts && Array.isArray(cachedAlerts.alerts)) {
        state.alertsData = cachedAlerts;
        state.alertsIsOffline = true;
      } else {
        state.alertsData = { fetchedAt: null, pubDate: '', alerts: [] };
        state.alertsIsOffline = true;
      }
      SkyPulse.map.renderAlertPolygons(state.alertsData.alerts);
      renderAlertsUI();
      if (options && options.showFeedback) {
        showToast('Offline — showing saved warnings', 'warn');
      }
      return;
    }

    try {
      const result = await SkyPulse.api.fetchBmkgAlerts(state.capDetailCache);
      state.alertsData = result;
      state.alertsIsOffline = false;
      persistCapDetailCache();
      writeStorage(STORAGE_KEYS.ALERTS_CACHE, result);
      SkyPulse.map.renderAlertPolygons(result.alerts);
      if (options && options.showFeedback) {
        showToast(`BMKG warnings checked (${result.alerts.length} nationwide)`);
      }
    } catch (_) {
      if (cachedAlerts && Array.isArray(cachedAlerts.alerts)) {
        state.alertsData = cachedAlerts;
        state.alertsIsOffline = true;
      }
      SkyPulse.map.renderAlertPolygons(state.alertsData.alerts);
      if (options && options.showFeedback) {
        showToast('Could not reach BMKG right now', 'warn');
      }
    }

    renderAlertsUI();
  }

  async function refreshAll(options) {
    if (state.isRefreshing) {
      return;
    }
    state.isRefreshing = true;
    el.refreshBtn.classList.add('is-spinning');
    try {
      await Promise.all([refreshWeatherData(), refreshAlertsData()]);
      if (options && options.showFeedback) {
        showToast(
          !navigator.onLine || state.weatherIsOffline
            ? 'Offline — showing saved weather snapshot'
            : `Updated weather & warnings for ${state.location.name}`
        );
      }
    } finally {
      state.isRefreshing = false;
      el.refreshBtn.classList.remove('is-spinning');
    }
  }

  function selectLocation(loc, options) {
    state.location = { ...loc };
    state.expandedAlertIds = {};
    writeStorage(STORAGE_KEYS.LOCATION, state.location);
    if (!options || !options.skipRecent) {
      addRecentSearch(state.location);
    }
    SkyPulse.map.setLocation(
      state.location.latitude,
      state.location.longitude,
      formatLocationLabel(state.location)
    );
    renderLocationBar();
    renderFavoritesAndRecent();
    refreshWeatherData();
    renderAlertsUI();
  }

  function renderDropdownSearchResults(results, query) {
    el.headerSearchResults.textContent = '';
    if (!results || results.length === 0) {
      const li = document.createElement('li');
      const msg = document.createElement('div');
      msg.className = 'search-result-btn';
      msg.textContent = query
        ? `No locations found for "${query}"`
        : 'Type at least 2 characters';
      li.appendChild(msg);
      el.headerSearchResults.appendChild(li);
      el.headerSearchResults.hidden = false;
      el.headerSearchInput.setAttribute('aria-expanded', 'true');
      return;
    }

    results.forEach((item) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'search-result-btn';

      const left = document.createElement('div');
      const title = document.createElement('span');
      title.className = 'search-result-main';
      title.textContent = item.name;
      const sub = document.createElement('span');
      sub.className = 'search-result-sub';
      sub.textContent = [item.admin1, item.country].filter(Boolean).join(', ');
      left.append(title, sub);

      const coords = document.createElement('span');
      coords.className = 'search-result-sub';
      coords.textContent = `${item.latitude.toFixed(2)}, ${item.longitude.toFixed(2)}`;

      btn.append(left, coords);
      btn.addEventListener('click', () => {
        el.headerSearchResults.hidden = true;
        el.headerSearchInput.setAttribute('aria-expanded', 'false');
        el.headerSearchInput.value = '';
        selectLocation(item);
        setActiveView('dashboard');
      });

      li.appendChild(btn);
      el.headerSearchResults.appendChild(li);
    });

    el.headerSearchResults.hidden = false;
    el.headerSearchInput.setAttribute('aria-expanded', 'true');
  }

  function renderLocationsPageResults(results, query) {
    el.locationsSearchResults.textContent = '';
    if (!results || results.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      empty.textContent = `No matching places found for "${query}".`;
      el.locationsSearchResults.appendChild(empty);
      return;
    }

    results.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'location-item-row';

      const info = document.createElement('div');
      const main = document.createElement('div');
      main.className = 'search-result-main';
      main.textContent = formatLocationLabel(item);
      const sub = document.createElement('span');
      sub.className = 'search-result-sub';
      sub.textContent = `Lat ${item.latitude.toFixed(3)}, Lon ${item.longitude.toFixed(3)} • ${item.timezone}`;
      info.append(main, sub);

      const actions = document.createElement('div');
      actions.className = 'location-item-actions';

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'btn btn-primary btn-sm';
      selectBtn.textContent = 'Select';
      selectBtn.addEventListener('click', () => {
        selectLocation(item);
        setActiveView('dashboard');
      });

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'btn btn-outline btn-sm';
      favBtn.textContent = isLocationFavorited(item) ? 'Saved' : 'Save';
      favBtn.addEventListener('click', () => {
        if (!isLocationFavorited(item)) {
          toggleFavorite(item);
          favBtn.textContent = 'Saved';
        }
      });

      actions.append(selectBtn, favBtn);
      li.append(info, actions);
      el.locationsSearchResults.appendChild(li);
    });
  }

  async function handleHeaderSearch(autoPickFirst) {
    const query = el.headerSearchInput.value.trim();
    if (query.length < 2) {
      el.headerSearchResults.hidden = true;
      el.headerSearchInput.setAttribute('aria-expanded', 'false');
      if (autoPickFirst) {
        el.headerSearchInput.focus();
        showToast('Type at least 2 letters to search a city', 'warn');
      }
      return;
    }
    try {
      const results = await SkyPulse.api.searchLocations(query);
      if (autoPickFirst && results.length > 0) {
        el.headerSearchResults.hidden = true;
        el.headerSearchInput.setAttribute('aria-expanded', 'false');
        el.headerSearchInput.value = '';
        selectLocation(results[0]);
        setActiveView('dashboard');
        showToast(`Switched to ${results[0].name}`);
        return;
      }
      renderDropdownSearchResults(results, query);
    } catch (_) {
      showBanner('Location search failed. Check your connection and try again.', 'error');
      showToast('Search failed — check connection', 'warn');
    }
  }

  async function handleLocationsSearch() {
    const query = el.locationsSearchInput.value.trim();
    if (query.length < 2) {
      el.locationsSearchInput.focus();
      showToast('Type at least 2 letters to search a city', 'warn');
      return;
    }
    try {
      const results = await SkyPulse.api.searchLocations(query);
      renderLocationsPageResults(results, query);
    } catch (_) {
      showBanner('Unable to search locations while offline.', 'error');
      showToast('Cannot search cities while offline', 'warn');
    }
  }

  function handleGeolocate() {
    if (!navigator.geolocation) {
      showBanner('Geolocation is not supported by your browser.', 'warn');
      showToast('Location detection not supported by browser', 'warn');
      return;
    }
    showBanner('Requesting your current location...', 'info');
    showToast('Detecting your current location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gpsLoc = {
          id: 'gps-current',
          name: 'Current Location',
          admin1: '',
          country: 'GPS Coordinates',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          timezone: 'auto'
        };
        showBanner('', '');
        selectLocation(gpsLoc, { skipRecent: true });
        setActiveView('dashboard');
        showToast('Updated to your detected location');
      },
      () => {
        showBanner('Unable to access your GPS location. Please search for a city manually.', 'warn');
        showToast('Location blocked or unavailable — search manually', 'warn');
      },
      { timeout: 10000 }
    );
  }

  function setActiveView(viewName) {
    const validViews = ['dashboard', 'forecast', 'alerts', 'locations', 'settings', 'about'];
    const target = validViews.includes(viewName) ? viewName : 'dashboard';
    state.activeView = target;

    document.querySelectorAll('[data-view-panel]').forEach((panel) => {
      const isMatch = panel.getAttribute('data-view-panel') === target;
      panel.hidden = !isMatch;
      panel.classList.toggle('active', isMatch);
    });

    el.locationContextBar.hidden =
      target === 'settings' || target === 'about' || target === 'locations';

    document.querySelectorAll('[data-view]').forEach((btn) => {
      const isMatch = btn.getAttribute('data-view') === target;
      btn.classList.toggle('active', isMatch);
      if (isMatch) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    if (global.location.hash !== `#${target}`) {
      history.replaceState(null, '', `#${target}`);
    }

    closeMobileSidebar();

    if (target === 'dashboard') {
      SkyPulse.map.invalidateSize();
      renderTrendSection();
    } else if (target === 'forecast') {
      renderForecastView();
    }
  }

  function openMobileSidebar() {
    el.sidebar.classList.add('is-open');
    el.sidebarBackdrop.hidden = false;
    el.menuToggleBtn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove('is-open');
    el.sidebarBackdrop.hidden = true;
    el.menuToggleBtn.setAttribute('aria-expanded', 'false');
  }

  function updateUnit(unit) {
    state.settings.unit = unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
    writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
    applySettingsUI();
    renderAllWeatherViews();
  }

  function updateTheme(theme) {
    state.settings.theme = theme === 'dark' ? 'dark' : 'light';
    writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
    applySettingsUI();
    renderTrendSection();
    renderForecastView();
  }

  function scheduleAutoRefresh() {
    if (state.refreshTimerId) {
      global.clearInterval(state.refreshTimerId);
      state.refreshTimerId = null;
    }
    const mins = Number(state.settings.refreshMinutes);
    if (mins > 0) {
      state.refreshTimerId = global.setInterval(() => {
        refreshAll();
      }, mins * 60 * 1000);
    }
  }

  function bindEvents() {
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveView(btn.getAttribute('data-view'));
      });
    });

    document.querySelectorAll('[data-jump-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveView(btn.getAttribute('data-jump-view'));
      });
    });

    el.brandLogoLink.addEventListener('click', (event) => {
      event.preventDefault();
      setActiveView('dashboard');
    });

    el.headerSettingsBtn.addEventListener('click', () => {
      setActiveView('settings');
    });

    el.menuToggleBtn.addEventListener('click', () => {
      if (el.sidebar.classList.contains('is-open')) {
        closeMobileSidebar();
      } else {
        openMobileSidebar();
      }
    });

    if (el.sidebarCloseBtn) {
      el.sidebarCloseBtn.addEventListener('click', closeMobileSidebar);
    }

    el.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeMobileSidebar();
        el.headerSearchResults.hidden = true;
        el.headerSearchInput.setAttribute('aria-expanded', 'false');
      }
    });

    document.addEventListener('click', (event) => {
      if (!el.headerSearchForm.contains(event.target)) {
        el.headerSearchResults.hidden = true;
        el.headerSearchInput.setAttribute('aria-expanded', 'false');
      }
    });

    el.headerSearchInput.addEventListener('input', () => {
      if (state.searchDebounceId) {
        global.clearTimeout(state.searchDebounceId);
      }
      state.searchDebounceId = global.setTimeout(() => {
        handleHeaderSearch(false);
      }, 300);
    });

    el.headerSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      handleHeaderSearch(true);
    });

    el.quickUnitBtn.addEventListener('click', () => {
      const next = state.settings.unit === 'celsius' ? 'fahrenheit' : 'celsius';
      updateUnit(next);
    });

    el.themeToggleBtn.addEventListener('click', () => {
      const next = state.settings.theme === 'dark' ? 'light' : 'dark';
      updateTheme(next);
    });

    el.statusBadge.addEventListener('click', () => {
      refreshAll({ showFeedback: true });
    });

    el.refreshBtn.addEventListener('click', () => {
      refreshAll({ showFeedback: true });
    });

    el.refreshAlertsOnlyBtn.addEventListener('click', () => {
      refreshAlertsData({ showFeedback: true });
    });

    el.toggleFavoriteBtn.addEventListener('click', () => {
      toggleFavorite(state.location);
    });

    el.geolocateBtn.addEventListener('click', handleGeolocate);
    el.locationsGeolocateBtn.addEventListener('click', handleGeolocate);

    document.querySelectorAll('[data-trend-hours]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.trendHours = Number(btn.getAttribute('data-trend-hours')) === 24 ? 24 : 12;
        document.querySelectorAll('[data-trend-hours]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderTrendSection();
      });
    });

    el.toggleDashboardTableBtn.addEventListener('click', () => {
      const willOpen = el.dashboardTrendTableWrap.hidden;
      el.dashboardTrendTableWrap.hidden = !willOpen;
      el.toggleDashboardTableBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      el.toggleDashboardTableBtn.textContent = willOpen ? 'Hide Hourly List' : 'Show Hourly List';
    });

    el.resetMapBtn.addEventListener('click', () => {
      SkyPulse.map.setLocation(
        state.location.latitude,
        state.location.longitude,
        formatLocationLabel(state.location)
      );
      showToast(`Centered map on ${state.location.name}`);
    });

    el.fitAlertsMapBtn.addEventListener('click', () => {
      const fitted = SkyPulse.map.fitAlertBounds();
      if (fitted) {
        showToast('Showing active BMKG warning areas');
      } else {
        showBanner('No active BMKG alert polygons are currently loaded to display on the map.', 'info');
        showToast('No warning polygon areas available right now', 'warn');
      }
    });

    el.tabHourlyBtn.addEventListener('click', () => {
      state.forecastTab = 'hourly';
      el.tabHourlyBtn.classList.add('active');
      el.tabHourlyBtn.setAttribute('aria-selected', 'true');
      el.tabDailyBtn.classList.remove('active');
      el.tabDailyBtn.setAttribute('aria-selected', 'false');
      el.panelHourly.hidden = false;
      el.panelDaily.hidden = true;
      renderForecastView();
    });

    el.tabDailyBtn.addEventListener('click', () => {
      state.forecastTab = 'daily';
      el.tabDailyBtn.classList.add('active');
      el.tabDailyBtn.setAttribute('aria-selected', 'true');
      el.tabHourlyBtn.classList.remove('active');
      el.tabHourlyBtn.setAttribute('aria-selected', 'false');
      el.panelDaily.hidden = false;
      el.panelHourly.hidden = true;
      renderForecastView();
    });

    el.toggleHourlyTableBtn.addEventListener('click', () => {
      const willShow = el.hourlyTableWrap.hidden;
      el.hourlyTableWrap.hidden = !willShow;
      el.toggleHourlyTableBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
      el.toggleHourlyTableBtn.textContent = willShow ? 'Hide Hourly List' : 'Show Hourly List';
    });

    el.toggleDailyTableBtn.addEventListener('click', () => {
      const willShow = el.dailyCardsWrap.hidden;
      el.dailyCardsWrap.hidden = !willShow;
      el.toggleDailyTableBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
      el.toggleDailyTableBtn.textContent = willShow ? 'Hide Day Cards' : 'Show Day Cards';
    });

    el.alertsFilterInput.addEventListener('input', () => {
      state.alertsFilter = el.alertsFilterInput.value;
      renderAlertsUI();
    });

    el.alertsNearToggle.addEventListener('change', () => {
      state.alertsNearOnly = el.alertsNearToggle.checked;
      renderAlertsUI();
    });

    el.locationsSearchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      handleLocationsSearch();
    });

    document.querySelectorAll('[data-setting-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateUnit(btn.getAttribute('data-setting-unit'));
      });
    });

    document.querySelectorAll('[data-setting-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        updateTheme(btn.getAttribute('data-setting-theme'));
      });
    });

    el.refreshIntervalSelect.addEventListener('change', () => {
      state.settings.refreshMinutes = Number(el.refreshIntervalSelect.value);
      writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
      applySettingsUI();
      scheduleAutoRefresh();
    });

    el.clearCacheBtn.addEventListener('click', () => {
      try {
        global.localStorage.removeItem(STORAGE_KEYS.WEATHER_CACHE);
        global.localStorage.removeItem(STORAGE_KEYS.ALERTS_CACHE);
        global.localStorage.removeItem(STORAGE_KEYS.CAP_DETAIL_CACHE);
        global.localStorage.removeItem(STORAGE_KEYS.RECENT);
      } catch (_) {
        // Ignore storage error.
      }
      state.capDetailCache = {};
      state.recent = [];
      renderFavoritesAndRecent();
      showBanner('Cached weather snapshots and recent searches cleared.', 'info');
      showToast('Saved weather cache cleared');
    });

    el.resetSettingsBtn.addEventListener('click', () => {
      state.settings = { ...DEFAULT_SETTINGS };
      writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
      applySettingsUI();
      scheduleAutoRefresh();
      renderAllWeatherViews();
      showBanner('Preferences restored to default values.', 'info');
      showToast('Settings restored to default');
    });

    global.addEventListener('online', () => {
      showBanner('Back online — refreshing live weather and alerts...', 'info');
      refreshAll();
    });

    global.addEventListener('offline', () => {
      updateConnectionStatusUI();
      showBanner('You are offline — showing latest cached snapshots when available.', 'warn');
      renderLocationBar();
    });

    global.addEventListener('hashchange', () => {
      const hashView = global.location.hash.replace('#', '');
      if (hashView) {
        setActiveView(hashView);
      }
    });
  }

  function init() {
    cacheElements();
    loadPersistedState();
    applySettingsUI();
    renderPresetLocations();
    renderFavoritesAndRecent();

    const mapReady = SkyPulse.map.init('map', state.location);
    el.mapFallbackMsg.hidden = mapReady;

    bindEvents();

    const initialHash = global.location.hash.replace('#', '');
    if (initialHash) {
      setActiveView(initialHash);
    }

    renderLocationBar();
    updateConnectionStatusUI();
    scheduleAutoRefresh();
    refreshAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
