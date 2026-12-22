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
    { id: '1650357', name: 'Bandung', admin1: 'Jawa Barat', country: 'Indonesia', countryCode: 'ID', latitude: -6.92222, longitude: 107.60694, timezone: 'Asia/Jakarta' },
    { id: '1625822', name: 'Surabaya', admin1: 'Jawa Timur', country: 'Indonesia', countryCode: 'ID', latitude: -7.24917, longitude: 112.75083, timezone: 'Asia/Jakarta' },
    { id: '1621177', name: 'Yogyakarta', admin1: 'Yogyakarta', country: 'Indonesia', countryCode: 'ID', latitude: -7.78278, longitude: 110.36083, timezone: 'Asia/Jakarta' },
    { id: '1645528', name: 'Denpasar', admin1: 'Bali', country: 'Indonesia', countryCode: 'ID', latitude: -8.65, longitude: 115.21667, timezone: 'Asia/Makassar' },
    { id: '1634614', name: 'Medan', admin1: 'Sumatera Utara', country: 'Indonesia', countryCode: 'ID', latitude: 3.58333, longitude: 98.66667, timezone: 'Asia/Jakarta' },
    { id: '1880252', name: 'Singapura', admin1: '', country: 'Singapura', countryCode: 'SG', latitude: 1.28967, longitude: 103.85007, timezone: 'Asia/Singapore' },
    { id: '1850147', name: 'Tokyo', admin1: 'Tokyo', country: 'Jepang', countryCode: 'JP', latitude: 35.6895, longitude: 139.69171, timezone: 'Asia/Tokyo' }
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
    isRefreshing: false,
    mapPickSeq: 0,
    pendingPopupOpen: false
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
      // Abaikan kegagalan storage pada mode privat.
    }
  }

  function getLocationKey(loc) {
    return `${Number(loc.latitude).toFixed(3)},${Number(loc.longitude).toFixed(3)}`;
  }

  function formatLocationLabel(loc) {
    if (!loc) {
      return 'Lokasi Tidak Diketahui';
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
    el.themeToggleLabel = document.getElementById('themeToggleLabel');
    el.themeIconSun = document.getElementById('themeIconSun');
    el.themeIconMoon = document.getElementById('themeIconMoon');
    el.refreshBtn = document.getElementById('refreshBtn');

    el.statusBanner = document.getElementById('statusBanner');
    el.locationContextBar = document.getElementById('locationContextBar');
    el.currentLocationName = document.getElementById('currentLocationName');
    el.currentLocationMeta = document.getElementById('currentLocationMeta');
    el.lastUpdatedText = document.getElementById('lastUpdatedText');
    el.toggleFavoriteBtn = document.getElementById('toggleFavoriteBtn');
    el.geolocateBtn = document.getElementById('geolocateBtn');
    el.quickCityStrip = document.getElementById('quickCityStrip');

    el.heroWeatherCard = document.getElementById('heroWeatherCard');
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
    el.currentRainProb = document.getElementById('currentRainProb');
    el.currentRainDesc = document.getElementById('currentRainDesc');
    el.currentRainTotal = document.getElementById('currentRainTotal');

    el.localStatusCard = document.getElementById('localStatusCard');
    el.localStatusIcon = document.getElementById('localStatusIcon');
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
    el.mobileAlertBadge = document.getElementById('mobileAlertBadge');

    el.resetMapBtn = document.getElementById('resetMapBtn');
    el.fitAlertsMapBtn = document.getElementById('fitAlertsMapBtn');
    el.toggleMapExpandBtn = document.getElementById('toggleMapExpandBtn');
    el.mapFallbackMsg = document.getElementById('mapFallbackMsg');

    el.dashboardDailySummary = document.getElementById('dashboardDailySummary');
    el.dashboardDailyCards = document.getElementById('dashboardDailyCards');
    el.openForecast7dBtn = document.getElementById('openForecast7dBtn');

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
    el.autoRefreshMeta = document.getElementById('autoRefreshMeta');

    el.refreshIntervalSelect = document.getElementById('refreshIntervalSelect');
    el.clearCacheBtn = document.getElementById('clearCacheBtn');
    el.resetSettingsBtn = document.getElementById('resetSettingsBtn');
    el.cacheInfoText = document.getElementById('cacheInfoText');
    el.trustLastUpdated = document.getElementById('trustLastUpdated');
    el.hlTempTitle = document.getElementById('hlTempTitle');
    el.hlTempMeta = document.getElementById('hlTempMeta');
    el.hlTempBadge = document.getElementById('hlTempBadge');
    el.hlRainTitle = document.getElementById('hlRainTitle');
    el.hlRainMeta = document.getElementById('hlRainMeta');
    el.hlRainBadge = document.getElementById('hlRainBadge');
    el.hlAlertTitle = document.getElementById('hlAlertTitle');
    el.hlAlertMeta = document.getElementById('hlAlertMeta');
    el.hlAlertBadge = document.getElementById('hlAlertBadge');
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
      el.statusBanner.className = 'alert-banner is-info';
      return;
    }
    el.statusBanner.textContent = message;
    el.statusBanner.className = `alert-banner ${variant === 'error' ? 'is-error' : variant === 'warn' ? 'is-warn' : 'is-info'}`;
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
      el.statusBadgeText.textContent = 'AKTIF';
    }
  }

  function applyThemeUI() {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    el.body.classList.toggle('dark-mode', isDark);
    el.themeToggleBtn.setAttribute(
      'aria-label',
      isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'
    );
    el.themeIconSun.toggleAttribute('hidden', !isDark);
    el.themeIconMoon.toggleAttribute('hidden', isDark);
    if (el.themeToggleLabel) {
      el.themeToggleLabel.textContent = isDark ? 'Terang' : 'Gelap';
    }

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
      isFahrenheit ? 'Satuan Fahrenheit, ubah ke Celsius' : 'Satuan Celsius, ubah ke Fahrenheit'
    );

    document.querySelectorAll('[data-setting-unit]').forEach((btn) => {
      const active = btn.getAttribute('data-setting-unit') === state.settings.unit;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    el.refreshIntervalSelect.value = String(state.settings.refreshMinutes);
    el.autoRefreshMeta.textContent =
      state.settings.refreshMinutes === 0
        ? 'Pembaruan otomatis: Manual saja'
        : `Pembaruan otomatis: Tiap ${state.settings.refreshMinutes} menit`;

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
    label.textContent = 'Kota cepat:';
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
          showToast(`Menampilkan cuaca ${loc.name}`);
        }
      });
      el.quickCityStrip.appendChild(btn);
    });

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'quick-city-pill quick-city-more';
    moreBtn.textContent = '+ Cari kota lain';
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
    const api = SkyPulse.api;
    el.currentLocationName.textContent = formatLocationLabel(state.location);
    const tzLabel =
      state.weather && state.weather.timezone
        ? state.weather.timezone.replace(/_/g, ' ')
        : state.location.timezone && state.location.timezone !== 'auto'
          ? state.location.timezone.replace(/_/g, ' ')
          : '';
    el.currentLocationMeta.textContent = tzLabel
      ? `Waktu lokal (${tzLabel})`
      : 'Laporan cuaca lokal';

    const isFav = isLocationFavorited(state.location);
    el.toggleFavoriteBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
    el.toggleFavoriteBtn.setAttribute(
      'aria-label',
      isFav ? 'Hapus kota dari daftar cepat' : 'Simpan kota ke daftar cepat'
    );

    if (state.weather && state.weather.current && state.weather.current.time) {
      const formattedTime = api.formatIndonesianDateTime(state.weather.current.time);
      const suffix = !navigator.onLine || state.weatherIsOffline ? ' (Data tersimpan offline)' : '';
      const updatedLabel = `Diperbarui ${formattedTime}${suffix}`;
      el.lastUpdatedText.textContent = updatedLabel;
      if (el.trustLastUpdated) {
        el.trustLastUpdated.textContent = updatedLabel;
      }
    } else {
      el.lastUpdatedText.textContent = 'Menunggu pembaruan cuaca...';
      if (el.trustLastUpdated) {
        el.trustLastUpdated.textContent = 'Memeriksa pembaruan...';
      }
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
      return 'Kelembapan udara';
    }
    if (humidity >= 80) {
      return 'Sangat lembap';
    }
    if (humidity >= 55) {
      return 'Cukup nyaman';
    }
    if (humidity >= 35) {
      return 'Udara segar & nyaman';
    }
    return 'Udara kering';
  }

  function setAdviceIcon(iconName) {
    el.adviceMainIcon.textContent = '';
    el.adviceMainIcon.appendChild(SkyPulse.api.createUiIcon(iconName, 20));
  }

  function appendAdviceTip(iconName, text) {
    const li = document.createElement('li');
    li.className = 'advice-tip-pill';
    const iconSpan = document.createElement('span');
    iconSpan.className = 'advice-tip-icon';
    iconSpan.setAttribute('aria-hidden', 'true');
    iconSpan.appendChild(SkyPulse.api.createUiIcon(iconName, 15));
    const textSpan = document.createElement('span');
    textSpan.textContent = text;
    li.append(iconSpan, textSpan);
    el.adviceTipsList.appendChild(li);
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
      setAdviceIcon('sun');
      el.adviceHeadline.textContent = `Memeriksa cuaca ${state.location.name}...`;
      el.adviceSubline.textContent = 'Ringkasan harian akan tampil setelah data diterima.';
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
      setAdviceIcon('warning');
      el.adviceHeadline.textContent = `Peringatan BMKG di sekitar ${state.location.name}`;
      el.adviceSubline.textContent = `${nearbyAlerts[0].title} — harap waspada saat beraktivitas di luar.`;
      el.adviceActionBtn.hidden = false;
      el.adviceActionBtn.textContent = 'Baca Peringatan';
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
      setAdviceIcon('umbrella');
      el.adviceHeadline.textContent = 'Sedia payung atau jas hujan';
      el.adviceSubline.textContent = isRainingNow
        ? `Saat ini sedang hujan di ${state.location.name}, dengan peluang hujan hingga ${maxRainProb}% ke depan.`
        : `Peluang hujan cukup tinggi hingga ${maxRainProb}% dalam 12 jam ke depan.`;
      el.adviceActionBtn.hidden = true;
    } else if (maxRainProb >= 30) {
      el.weatherAdviceCard.classList.add('is-rain');
      setAdviceIcon('umbrella');
      el.adviceHeadline.textContent = 'Siapkan payung lipat saat bepergian';
      el.adviceSubline.textContent = `Ada potensi hujan ringan hingga sedang (${maxRainProb}%) dalam 12 jam ke depan.`;
      el.adviceActionBtn.hidden = true;
    } else {
      el.weatherAdviceCard.classList.add('is-clear');
      setAdviceIcon('shield-check');
      el.adviceHeadline.textContent = 'Cuaca kondusif untuk beraktivitas';
      el.adviceSubline.textContent = `Risiko hujan rendah (maksimal ${maxRainProb}%) untuk 12 jam ke depan di ${state.location.name}.`;
      el.adviceActionBtn.hidden = true;
    }

    if (maxRainProb >= 60) {
      appendAdviceTip('umbrella', `Peluang hujan tinggi hingga ${maxRainProb}% dalam 12 jam`);
    } else if (maxRainProb >= 30) {
      appendAdviceTip('droplet', `Potensi hujan ringan–sedang (${maxRainProb}% dalam 12 jam)`);
    } else {
      appendAdviceTip('sun', `Cenderung cerah/berawan (peluang hujan ${maxRainProb}%)`);
    }

    const feelsLikeText = api.formatTemp(cur.apparentTemperature, unit, 0);
    if (typeof cur.apparentTemperature === 'number' && cur.apparentTemperature >= 30) {
      const feelDesc =
        typeof cur.relativeHumidity === 'number' && cur.relativeHumidity >= 75
          ? 'Terasa hangat & lembap'
          : 'Terasa cukup panas';
      appendAdviceTip('thermometer', `${feelDesc} (${feelsLikeText}) — perbanyak minum air`);
    } else if (typeof cur.apparentTemperature === 'number' && cur.apparentTemperature <= 20) {
      appendAdviceTip('thermometer', `Udara terasa sejuk (${feelsLikeText}) — gunakan jaket ringan`);
    } else {
      appendAdviceTip('thermometer', `Suhu terasa nyaman (${feelsLikeText})`);
    }

    if (nearbyAlerts.length > 0) {
      appendAdviceTip('warning', `${nearbyAlerts.length} peringatan resmi BMKG di sekitar ${state.location.name}`);
    } else {
      appendAdviceTip('shield-check', `Tidak ada peringatan cuaca ekstrem BMKG di ${state.location.name}`);
    }
  }

  function renderCurrentConditions() {
    const api = SkyPulse.api;
    const unit = state.settings.unit;

    el.currentConditionIcon.textContent = '';

    if (!state.weather || !state.weather.current) {
      el.heroWeatherCard.classList.remove('is-night');
      el.currentConditionIcon.appendChild(api.createWeatherIcon('partly-cloudy', 1, 22));
      el.currentTemp.textContent = unit === 'fahrenheit' ? '--°F' : '--°C';
      el.currentConditionText.textContent = 'Data cuaca sedang tidak tersedia';
      el.currentApparent.textContent = 'Terasa seperti --';
      el.currentDayNight.textContent = '--';
      el.currentHumidity.textContent = '--%';
      el.humidityComfortText.textContent = 'Kelembapan udara';
      el.currentWind.textContent = unit === 'fahrenheit' ? '-- mph' : '-- km/jam';
      el.currentWindStrength.textContent = 'Prakiraan harian';
      el.currentWindDir.textContent = 'Arah angin';
      el.currentRainProb.textContent = '--%';
      el.currentRainDesc.textContent = 'Peluang 12 jam ke depan';
      el.currentRainTotal.textContent = '-- mm';
      if (el.hlTempTitle) {
        el.hlTempTitle.textContent = 'Data suhu harian belum tersedia';
        el.hlTempMeta.textContent = 'Prakiraan harian Open-Meteo';
        el.hlTempBadge.textContent = '--';
      }
      if (el.hlRainTitle) {
        el.hlRainTitle.textContent = 'Menunggu prakiraan hujan';
        el.hlRainMeta.textContent = 'Curah hujan hari ini: -- mm';
        el.hlRainBadge.textContent = '--%';
        el.hlRainBadge.className = 'highlight-mag badge-info';
      }
      renderWeatherAdviceCard();
      SkyPulse.map.invalidateSize();
      return;
    }

    const cur = state.weather.current;
    const wmo = api.getWeatherInfo(cur.weatherCode, cur.isDay);
    const todayDaily = Array.isArray(state.weather.daily) && state.weather.daily[0] ? state.weather.daily[0] : null;
    const next12 = getUpcomingHourlySlice(12);
    const maxRain12 = next12.length
      ? Math.max(...next12.map((item) => item.precipitationProbability || 0))
      : 0;

    el.heroWeatherCard.classList.toggle('is-night', cur.isDay === 0);
    el.currentConditionIcon.appendChild(api.createWeatherIcon(wmo.kind, cur.isDay, 22));

    el.currentTemp.textContent = api.formatTemp(cur.temperature, unit, 1);
    el.currentConditionText.textContent = wmo.label;

    const hiLoText = todayDaily
      ? ` • Hari ini ${api.formatTemp(todayDaily.tempMax, unit, 0)}–${api.formatTemp(todayDaily.tempMin, unit, 0)}`
      : '';
    el.currentApparent.textContent = `Terasa seperti ${api.formatTemp(cur.apparentTemperature, unit, 1)}${hiLoText}`;
    el.currentDayNight.textContent = cur.isDay === 0 ? 'Malam Hari' : 'Siang Hari';

    el.currentHumidity.textContent =
      typeof cur.relativeHumidity === 'number' ? `${Math.round(cur.relativeHumidity)}%` : '--%';
    el.humidityComfortText.textContent = getHumidityComfortLabel(cur.relativeHumidity);

    const windDirShort = api.windDirectionLabel(cur.windDirection).replace(/^Dari arah\s+/i, '');
    const windStrengthShort = api.windStrengthLabel(cur.windSpeed)
      .replace(/^Angin sangat kencang$/i, 'Sangat kencang')
      .replace(/^Angin sepoi-sepoi$/i, 'Sepoi')
      .replace(/^Angin /i, '')
      .replace(/^Udara /i, '');
    el.currentWind.textContent = api.formatWind(cur.windSpeed, unit);
    el.currentWindStrength.textContent = todayDaily ? 'Prakiraan hari ini' : 'Curah hujan harian';
    el.currentWindDir.textContent = `${windStrengthShort} • ${windDirShort}`;

    el.currentRainProb.textContent = `${Math.round(maxRain12)}%`;
    el.currentRainDesc.textContent =
      maxRain12 >= 60
        ? 'Berpeluang besar hujan (12 jam)'
        : maxRain12 >= 30
          ? 'Berpotensi hujan ringan'
          : 'Peluang hujan rendah';
    el.currentRainTotal.textContent = todayDaily
      ? `${Number(todayDaily.precipitationSum || 0).toFixed(1)} mm`
      : '-- mm';

    if (el.hlTempTitle) {
      if (todayDaily) {
        const hi = api.formatTemp(todayDaily.tempMax, unit, 0);
        const lo = api.formatTemp(todayDaily.tempMin, unit, 0);
        el.hlTempTitle.textContent = `Maks ${hi} • Min ${lo}`;
        el.hlTempMeta.textContent = `Terasa seperti ${api.formatTemp(cur.apparentTemperature, unit, 0)} saat ini`;
        el.hlTempBadge.textContent = `${hi} / ${lo}`;
      } else {
        el.hlTempTitle.textContent = wmo.label;
        el.hlTempMeta.textContent = `Terasa ${api.formatTemp(cur.apparentTemperature, unit, 0)}`;
        el.hlTempBadge.textContent = api.formatTemp(cur.temperature, unit, 0);
      }
    }

    if (el.hlRainTitle) {
      const peakItem = next12.reduce(
        (best, item) => ((item.precipitationProbability || 0) > (best.precipitationProbability || 0) ? item : best),
        next12[0] || { precipitationProbability: 0, time: '' }
      );
      const peakHour = peakItem && peakItem.time ? peakItem.time.slice(11, 16) : '';
      const totalRainTxt = todayDaily ? `${Number(todayDaily.precipitationSum || 0).toFixed(1)} mm` : '-- mm';
      el.hlRainTitle.textContent =
        maxRain12 >= 60
          ? `Peluang hujan tinggi${peakHour ? ` (${peakHour})` : ''}`
          : maxRain12 >= 30
            ? `Potensi hujan ringan${peakHour ? ` sekitar ${peakHour}` : ''}`
            : `Peluang hujan rendah di ${state.location.name}`;
      el.hlRainMeta.textContent = `Curah hujan harian: ${totalRainTxt}`;
      el.hlRainBadge.textContent = `${Math.round(maxRain12)}%`;
      el.hlRainBadge.className = `highlight-mag ${maxRain12 >= 60 ? 'mag-high' : maxRain12 >= 30 ? 'mag-medium' : 'badge-info'}`;
    }

    renderWeatherAdviceCard();
    SkyPulse.map.invalidateSize();
  }

  function createWeatherCellNode(code, isDay) {
    const api = SkyPulse.api;
    const info = api.getWeatherInfo(code, isDay);
    const wrap = document.createElement('span');
    wrap.className = 'weather-inline-cell';
    wrap.appendChild(api.createWeatherIcon(info.kind, info.isDay, 20));
    const txt = document.createElement('span');
    txt.textContent = info.label;
    wrap.appendChild(txt);
    return wrap;
  }

  function renderTrendSection() {
    const api = SkyPulse.api;
    const charts = SkyPulse.charts;
    const unit = state.settings.unit;
    const isDark = state.settings.theme === 'dark';
    const slice = getUpcomingHourlySlice(state.trendHours);

    el.dashboardTrendTableBody.textContent = '';

    if (slice.length === 0) {
      el.trendChartSummary.textContent = 'Data prakiraan per jam belum tersedia';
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

    el.trendChartSummary.textContent = `${state.trendHours} jam ke depan: suhu ${minT}${unitSuffix} – ${maxT}${unitSuffix} • Peluang hujan maks ${maxRain}%`;

    const rendered = charts.renderHourlyComboChart('tempChart', slice, unit, isDark, false);
    el.tempChartFallback.hidden = rendered;

    const fragment = document.createDocumentFragment();
    slice.forEach((item) => {
      const tr = document.createElement('tr');
      const hourNum = item.time ? Number(item.time.slice(11, 13)) : 12;
      const isDayHour = hourNum >= 6 && hourNum < 18 ? 1 : 0;

      const tdTime = document.createElement('td');
      tdTime.textContent = item.time ? item.time.slice(11, 16) : '--';

      const tdCond = document.createElement('td');
      tdCond.appendChild(createWeatherCellNode(item.weatherCode, isDayHour));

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

  function createDailyForecastCard(day, index, unit) {
    const api = SkyPulse.api;
    const card = document.createElement('article');
    card.className = `daily-card${index === 0 ? ' is-today' : ''}`;

    const dayEl = document.createElement('div');
    dayEl.className = 'daily-card-day';
    dayEl.textContent = index === 0 ? `Hari Ini • ${api.formatIndonesianDay(day.date)}` : api.formatIndonesianDay(day.date);

    const condEl = document.createElement('div');
    condEl.className = 'daily-card-cond';
    condEl.appendChild(createWeatherCellNode(day.weatherCode, 1));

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
    rainEl.textContent = `Hujan: ${Math.round(day.precipitationProbMax || 0)}% (${Number(day.precipitationSum || 0).toFixed(1)}\u00A0mm)`;

    card.append(dayEl, condEl, tempsEl, rainEl);
    return card;
  }

  function renderDashboardDailySection() {
    if (!el.dashboardDailyCards) {
      return;
    }
    el.dashboardDailyCards.textContent = '';
    const daily = state.weather && Array.isArray(state.weather.daily) ? state.weather.daily : [];

    if (el.dashboardDailySummary) {
      el.dashboardDailySummary.textContent = daily.length
        ? `Prakiraan 7 hari untuk ${state.location.name} (${Number(state.location.latitude).toFixed(2)}, ${Number(state.location.longitude).toFixed(2)})`
        : 'Menunggu prakiraan 7 hari ke depan...';
    }

    if (daily.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'Prakiraan 7 hari belum tersedia untuk titik ini.';
      el.dashboardDailyCards.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    daily.slice(0, 7).forEach((day, idx) => {
      fragment.appendChild(createDailyForecastCard(day, idx, state.settings.unit));
    });
    el.dashboardDailyCards.appendChild(fragment);
  }

  function buildMarkerWeatherSummary() {
    if (!state.weather || !state.weather.current) {
      return null;
    }
    const api = SkyPulse.api;
    const unit = state.settings.unit;
    const cur = state.weather.current;
    const wmo = api.getWeatherInfo(cur.weatherCode, cur.isDay);
    const todayDaily = Array.isArray(state.weather.daily) && state.weather.daily[0] ? state.weather.daily[0] : null;
    const next12 = getUpcomingHourlySlice(12);
    const maxRain12 = next12.length
      ? Math.max(...next12.map((item) => item.precipitationProbability || 0))
      : 0;

    return {
      tempText: api.formatTemp(cur.temperature, unit, 1),
      conditionText: wmo.label,
      humidityText: typeof cur.relativeHumidity === 'number' ? `${Math.round(cur.relativeHumidity)}%` : '--%',
      windText: api.formatWind(cur.windSpeed, unit),
      rainProbText: `${Math.round(maxRain12)}%`,
      dailyRangeText: todayDaily
        ? `Hari ini: ${api.formatTemp(todayDaily.tempMax, unit, 0)} / ${api.formatTemp(todayDaily.tempMin, unit, 0)}`
        : ''
    };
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
          const hourNum = item.time ? Number(item.time.slice(11, 13)) : 12;
          const isDayHour = hourNum >= 6 && hourNum < 18 ? 1 : 0;

          const tdTime = document.createElement('td');
          tdTime.textContent = item.time ? api.formatIndonesianDateTime(item.time) : '--';

          const tdCond = document.createElement('td');
          tdCond.appendChild(createWeatherCellNode(item.weatherCode, isDayHour));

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
      daily.forEach((day, idx) => {
        fragment.appendChild(createDailyForecastCard(day, idx, unit));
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

  function translateSeverity(severity) {
    if (!severity) {
      return '';
    }
    const map = {
      Extreme: 'Ekstrem',
      Severe: 'Berat',
      Moderate: 'Waspada',
      Minor: 'Ringan'
    };
    return map[severity] || severity;
  }

  function formatAlertTimeRange(alert) {
    if (alert.detail && (alert.detail.effective || alert.detail.expires)) {
      const eff = alert.detail.effective ? alert.detail.effective.slice(11, 16) : '';
      const exp = alert.detail.expires ? alert.detail.expires.slice(11, 16) : '';
      if (eff && exp) {
        return `Berlaku pukul ${eff} – ${exp}`;
      }
    }
    return alert.pubDate
      ? `Rilis BMKG: ${SkyPulse.api.formatRssDateIndonesian(alert.pubDate)}`
      : 'Peringatan Aktif BMKG';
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
        // Pertahankan ringkasan RSS jika detail XML gagal dimuat.
      }
    }
  }

  function createAlertListItem(alert) {
    const api = SkyPulse.api;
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
    glyph.appendChild(api.createUiIcon('warning', 17));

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
      sevPill.textContent = translateSeverity(alert.detail.severity);
      metaLine.appendChild(sevPill);
    }

    if (isNearby) {
      const nearPill = document.createElement('span');
      nearPill.className = 'alert-pill';
      nearPill.textContent = `Dekat ${state.location.name}`;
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

      const rawDesc =
        (alert.detail && alert.detail.description) ||
        alert.description ||
        'Rincian peringatan belum tersedia.';
      const descP = document.createElement('p');
      descP.className = 'alert-description';
      descP.textContent = api.formatReadableBmkgText(rawDesc);
      details.appendChild(descP);

      if (alert.detail && alert.detail.areaDesc) {
        const areaP = document.createElement('p');
        areaP.className = 'stat-meta';
        areaP.textContent = `Wilayah Provinsi: ${alert.detail.areaDesc}`;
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
        mapBtn.textContent = 'Lihat Area di Peta';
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

      const safeCapUrl = api.safeHttpsUrl(alert.link, 'bmkg.go.id');
      if (safeCapUrl) {
        const capLink = document.createElement('a');
        capLink.className = 'btn btn-outline btn-sm';
        capLink.href = safeCapUrl;
        capLink.target = '_blank';
        capLink.rel = 'noopener noreferrer';
        capLink.textContent = 'Buka Sumber Resmi BMKG';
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
    const api = SkyPulse.api;
    const allAlerts = state.alertsData.alerts || [];
    const sorted = [...allAlerts].sort((a, b) => {
      const aNear = isAlertNearLocation(a, state.location) ? 1 : 0;
      const bNear = isAlertNearLocation(b, state.location) ? 1 : 0;
      return bNear - aNear;
    });

    const nearbyCount = sorted.filter((a) => isAlertNearLocation(a, state.location)).length;

    el.localStatusIcon.textContent = '';
    el.localStatusCard.classList.remove('is-ok', 'is-warn', 'is-alert');
    el.heroWeatherCard.classList.toggle('is-alert', nearbyCount > 0);

    if (nearbyCount > 0) {
      el.localStatusCard.classList.add('is-warn');
      el.localStatusIcon.appendChild(api.createUiIcon('warning', 18));
      el.currentAlertCount.textContent = `${nearbyCount} Peringatan`;
      el.currentAlertStatus.textContent = `Ada peringatan dini BMKG di sekitar ${state.location.name}`;
    } else {
      el.localStatusCard.classList.add('is-ok');
      el.localStatusIcon.appendChild(api.createUiIcon('shield-check', 18));
      el.currentAlertCount.textContent = 'Aman';
      el.currentAlertStatus.textContent =
        allAlerts.length > 0
          ? `Tidak ada peringatan di ${state.location.name} (${allAlerts.length} di provinsi lain)`
          : 'Tidak ada peringatan cuaca ekstrem di Indonesia';
    }

    if (el.hlAlertTitle) {
      if (nearbyCount > 0) {
        el.hlAlertTitle.textContent = `${nearbyCount} peringatan dekat ${state.location.name}`;
        el.hlAlertMeta.textContent = `${allAlerts.length} peringatan aktif nasional BMKG`;
        el.hlAlertBadge.textContent = `${nearbyCount} Waspada`;
        el.hlAlertBadge.className = 'highlight-mag mag-high';
      } else {
        el.hlAlertTitle.textContent = `${state.location.name} terpantau aman`;
        el.hlAlertMeta.textContent =
          allAlerts.length > 0
            ? `${allAlerts.length} peringatan aktif di wilayah lain Indonesia`
            : 'Tidak ada peringatan aktif nasional';
        el.hlAlertBadge.textContent = 'Aman';
        el.hlAlertBadge.className = 'highlight-mag badge-ok';
      }
    }

    // Badge navigasi hanya tampil menonjol jika ada peringatan di sekitar kota pilihan.
    if (nearbyCount > 0) {
      el.sidebarAlertBadge.textContent = String(nearbyCount);
      el.sidebarAlertBadge.hidden = false;
      if (el.mobileAlertBadge) {
        el.mobileAlertBadge.hidden = false;
      }
    } else {
      el.sidebarAlertBadge.hidden = true;
      if (el.mobileAlertBadge) {
        el.mobileAlertBadge.hidden = true;
      }
    }

    if (el.dashboardLocalAlertNotice) {
      if (allAlerts.length === 0) {
        el.dashboardLocalAlertNotice.hidden = true;
      } else if (nearbyCount > 0) {
        el.dashboardLocalAlertNotice.hidden = false;
        el.dashboardLocalAlertNotice.className = 'alert-banner is-warn local-alert-banner';
        el.dashboardLocalAlertNotice.textContent = `${nearbyCount} peringatan BMKG aktif di sekitar ${state.location.name}. Ketuk daftar di bawah untuk membaca detail wilayah.`;
      } else {
        el.dashboardLocalAlertNotice.hidden = false;
        el.dashboardLocalAlertNotice.className = 'alert-banner is-ok local-alert-banner';
        el.dashboardLocalAlertNotice.textContent = `Wilayah ${state.location.name} terpantau aman. Berikut ${allAlerts.length} peringatan aktif untuk provinsi lain di Indonesia.`;
      }
    }

    const dashSub = state.alertsIsOffline
      ? 'Menampilkan peringatan tersimpan (Offline)'
      : 'Peringatan dini cuaca ekstrem langsung dari BMKG.go.id';
    el.dashboardAlertsMeta.textContent = dashSub;
    el.alertsFeedMeta.textContent = `${allAlerts.length} peringatan aktif nasional • ${nearbyCount} di sekitar ${state.location.name}`;

    renderAlertsList(
      el.dashboardAlertsList,
      sorted.slice(0, 6),
      'Tidak ada peringatan dini aktif saat ini'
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
        ? `Tidak ada peringatan BMKG di sekitar ${state.location.name}`
        : query
          ? 'Tidak ada peringatan yang cocok dengan pencarian Anda'
          : 'Tidak ada peringatan dini aktif saat ini'
    );
    renderWeatherAdviceCard();
    SkyPulse.map.invalidateSize();
  }

  function renderFavoritesAndRecent() {
    el.favoritesList.textContent = '';
    el.recentSearchesList.textContent = '';

    const activeKey = getLocationKey(state.location);

    if (state.favorites.length === 0) {
      const emptyFull = document.createElement('li');
      emptyFull.className = 'empty-state';
      emptyFull.textContent = 'Belum ada kota tersimpan. Klik ikon bintang di beranda untuk menyimpan kota favorit.';
      el.favoritesList.appendChild(emptyFull);
    } else {
      state.favorites.forEach((loc) => {
        const key = getLocationKey(loc);

        const fullLi = document.createElement('li');
        fullLi.className = 'location-item-row';
        const infoDiv = document.createElement('div');
        const titleDiv = document.createElement('div');
        titleDiv.className = 'search-result-main';
        titleDiv.textContent = formatLocationLabel(loc);
        const subDiv = document.createElement('span');
        subDiv.className = 'search-result-sub';
        subDiv.textContent = loc.timezone && loc.timezone !== 'auto'
          ? `Zona waktu: ${loc.timezone.replace(/_/g, ' ')}`
          : `Koordinat: ${Number(loc.latitude).toFixed(2)}, ${Number(loc.longitude).toFixed(2)}`;
        infoDiv.append(titleDiv, subDiv);

        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'location-item-actions';

        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'btn btn-primary btn-sm';
        loadBtn.textContent = key === activeKey ? 'Aktif' : 'Pilih';
        loadBtn.addEventListener('click', () => {
          selectLocation(loc);
          setActiveView('dashboard');
        });

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'btn btn-outline btn-sm';
        removeBtn.textContent = 'Hapus';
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
      emptyRecent.textContent = 'Riwayat kota yang baru dicari akan muncul di sini.';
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
        openBtn.textContent = 'Lihat';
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
    const activeKey = getLocationKey(state.location);
    PRESET_LOCATIONS.forEach((loc) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      const isAct = getLocationKey(loc) === activeKey;
      chip.className = `preset-chip-btn${isAct ? ' is-active' : ''}`;
      chip.textContent = `${loc.name}${loc.countryCode && loc.countryCode !== 'ID' ? ` (${loc.countryCode})` : ''}`;
      chip.setAttribute('aria-pressed', isAct ? 'true' : 'false');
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
    renderPresetLocations();
    renderCurrentConditions();
    renderDashboardDailySection();
    renderTrendSection();
    renderForecastView();
    renderAlertsUI();
    SkyPulse.map.updateMarkerWeather(
      formatLocationLabel(state.location),
      state.location.latitude,
      state.location.longitude,
      buildMarkerWeatherSummary(),
      state.pendingPopupOpen
    );
    state.pendingPopupOpen = false;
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
      wasFav ? `${loc.name} dihapus dari kota tersimpan` : `${loc.name} disimpan ke daftar cepat`
    );
  }

  function removeFavorite(loc) {
    const key = getLocationKey(loc);
    state.favorites = state.favorites.filter((item) => getLocationKey(item) !== key);
    writeStorage(STORAGE_KEYS.FAVORITES, state.favorites);
    renderLocationBar();
    renderFavoritesAndRecent();
    showToast(`${loc.name} dihapus dari kota tersimpan`);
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
          `Mode offline — menampilkan data cuaca tersimpan untuk ${loc.name}.`,
          'warn'
        );
      } else {
        state.weather = null;
        state.weatherIsOffline = true;
        showBanner('Tidak ada koneksi internet — gagal memuat cuaca untuk lokasi ini.', 'error');
      }
      renderAllWeatherViews();
      return;
    }

    try {
      const weather = await SkyPulse.api.fetchWeather(loc.latitude, loc.longitude);
      state.weather = weather;
      state.weatherIsOffline = false;
      if ((!loc.timezone || loc.timezone === 'auto') && weather.timezone) {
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
          `Gagal mengambil data terbaru — menampilkan data tersimpan untuk ${loc.name} (Offline).`,
          'warn'
        );
      } else {
        state.weather = null;
        state.weatherIsOffline = true;
        showBanner('Gagal terhubung ke server Open-Meteo. Periksa koneksi internet lalu coba lagi.', 'error');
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
        showToast('Mode offline — menampilkan peringatan tersimpan', 'warn');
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
        showToast(`Peringatan BMKG diperbarui (${result.alerts.length} aktif nasional)`);
      }
    } catch (_) {
      if (cachedAlerts && Array.isArray(cachedAlerts.alerts)) {
        state.alertsData = cachedAlerts;
        state.alertsIsOffline = true;
      }
      SkyPulse.map.renderAlertPolygons(state.alertsData.alerts);
      if (options && options.showFeedback) {
        showToast('Server BMKG belum dapat dijangkau saat ini', 'warn');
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
            ? 'Mode offline — menampilkan data tersimpan'
            : `Cuaca & peringatan ${state.location.name} diperbarui`
        );
      }
    } finally {
      state.isRefreshing = false;
      el.refreshBtn.classList.remove('is-spinning');
    }
  }

  function selectLocation(loc, options) {
    const opts = options || {};
    state.location = { ...loc };
    state.expandedAlertIds = {};
    writeStorage(STORAGE_KEYS.LOCATION, state.location);
    if (!opts.skipRecent) {
      addRecentSearch(state.location);
    }
    SkyPulse.map.setLocation(
      state.location.latitude,
      state.location.longitude,
      formatLocationLabel(state.location),
      {
        preserveZoom: Boolean(opts.preserveZoom),
        openPopup: Boolean(opts.openPopup),
        weatherSummary: opts.openPopup ? buildMarkerWeatherSummary() : null
      }
    );
    renderLocationBar();
    renderPresetLocations();
    renderFavoritesAndRecent();
    refreshWeatherData();
    renderAlertsUI();
  }

  function handleMapPickLocation(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return;
    }
    const pickedLat = Number(lat.toFixed(4));
    const pickedLon = Number(lon.toFixed(4));
    state.mapPickSeq += 1;
    const pickSeq = state.mapPickSeq;
    state.weather = null;
    state.pendingPopupOpen = true;

    const tentativeLoc = {
      id: `pin-${pickedLat.toFixed(3)},${pickedLon.toFixed(3)}`,
      name: `Titik (${pickedLat.toFixed(2)}, ${pickedLon.toFixed(2)})`,
      admin1: 'Koordinat Peta',
      country: '',
      countryCode: '',
      latitude: pickedLat,
      longitude: pickedLon,
      timezone: 'auto'
    };

    selectLocation(tentativeLoc, {
      skipRecent: true,
      preserveZoom: true,
      openPopup: true
    });

    SkyPulse.api.reverseGeocode(pickedLat, pickedLon).then((resolved) => {
      if (state.mapPickSeq !== pickSeq || !resolved) {
        return;
      }
      const preservedTz =
        state.location && state.location.timezone && state.location.timezone !== 'auto'
          ? state.location.timezone
          : resolved.timezone || 'auto';
      state.location = {
        ...resolved,
        timezone: preservedTz
      };
      writeStorage(STORAGE_KEYS.LOCATION, state.location);
      renderLocationBar();
      renderDashboardDailySection();
      renderAlertsUI();
      SkyPulse.map.updateMarkerWeather(
        formatLocationLabel(state.location),
        state.location.latitude,
        state.location.longitude,
        buildMarkerWeatherSummary(),
        true
      );
      showToast(`Cuaca & 7 hari di ${state.location.name} dimuat`);
    });
  }

  function renderDropdownSearchResults(results, query) {
    el.headerSearchResults.textContent = '';
    if (!results || results.length === 0) {
      const li = document.createElement('li');
      const msg = document.createElement('div');
      msg.className = 'search-result-btn';
      msg.textContent = query
        ? `Kota "${query}" tidak ditemukan`
        : 'Ketik minimal 2 huruf';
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
      coords.textContent = item.countryCode || '';

      btn.append(left, coords);
      btn.addEventListener('click', () => {
        el.headerSearchResults.hidden = true;
        el.headerSearchInput.setAttribute('aria-expanded', 'false');
        el.headerSearchInput.value = '';
        selectLocation(item);
        setActiveView('dashboard');
        showToast(`Menampilkan cuaca ${item.name}`);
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
      empty.textContent = `Tidak ada hasil yang cocok untuk "${query}".`;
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
      sub.textContent = item.timezone && item.timezone !== 'auto'
        ? `Zona waktu: ${item.timezone.replace(/_/g, ' ')}`
        : `${item.latitude.toFixed(2)}, ${item.longitude.toFixed(2)}`;
      info.append(main, sub);

      const actions = document.createElement('div');
      actions.className = 'location-item-actions';

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'btn btn-primary btn-sm';
      selectBtn.textContent = 'Pilih';
      selectBtn.addEventListener('click', () => {
        selectLocation(item);
        setActiveView('dashboard');
      });

      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'btn btn-outline btn-sm';
      favBtn.textContent = isLocationFavorited(item) ? 'Tersimpan' : 'Simpan';
      favBtn.addEventListener('click', () => {
        if (!isLocationFavorited(item)) {
          toggleFavorite(item);
          favBtn.textContent = 'Tersimpan';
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
        showToast('Ketik minimal 2 huruf untuk mencari kota', 'warn');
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
        showToast(`Menampilkan cuaca ${results[0].name}`);
        return;
      }
      renderDropdownSearchResults(results, query);
    } catch (_) {
      showBanner('Pencarian lokasi gagal. Periksa koneksi internet Anda.', 'error');
      showToast('Gagal mencari kota — periksa koneksi', 'warn');
    }
  }

  async function handleLocationsSearch() {
    const query = el.locationsSearchInput.value.trim();
    if (query.length < 2) {
      el.locationsSearchInput.focus();
      showToast('Ketik minimal 2 huruf untuk mencari kota', 'warn');
      return;
    }
    try {
      const results = await SkyPulse.api.searchLocations(query);
      renderLocationsPageResults(results, query);
    } catch (_) {
      showBanner('Tidak dapat mencari lokasi saat offline.', 'error');
      showToast('Tidak dapat mencari kota saat offline', 'warn');
    }
  }

  function handleGeolocate() {
    if (!navigator.geolocation) {
      showBanner('Browser ini belum mendukung deteksi lokasi otomatis.', 'warn');
      showToast('Deteksi lokasi tidak didukung browser', 'warn');
      return;
    }
    showBanner('Meminta izin akses lokasi perangkat Anda...', 'info');
    showToast('Mendeteksi lokasi Anda...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gpsLoc = {
          id: 'gps-current',
          name: 'Lokasi Saya Saat Ini',
          admin1: '',
          country: 'Deteksi GPS',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          timezone: 'auto'
        };
        showBanner('', '');
        selectLocation(gpsLoc, { skipRecent: true });
        setActiveView('dashboard');
        showToast('Lokasi berhasil diperbarui sesuai posisi Anda');
      },
      () => {
        showBanner('Akses lokasi ditolak atau tidak tersedia. Silakan ketik nama kota secara manual.', 'warn');
        showToast('Izin lokasi ditolak — silakan cari kota manual', 'warn');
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

    if (target === 'dashboard') {
      SkyPulse.map.invalidateSize();
      renderTrendSection();
    } else if (target === 'forecast') {
      renderForecastView();
    }
  }

  function updateUnit(unit) {
    state.settings.unit = unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
    writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
    applySettingsUI();
    renderAllWeatherViews();
    showToast(
      state.settings.unit === 'fahrenheit'
        ? 'Satuan diubah ke Fahrenheit (°F)'
        : 'Satuan diubah ke Celsius (°C)'
    );
  }

  function updateTheme(theme) {
    state.settings.theme = theme === 'dark' ? 'dark' : 'light';
    writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
    applySettingsUI();
    renderTrendSection();
    renderForecastView();
    showToast(state.settings.theme === 'dark' ? 'Mode Gelap aktif' : 'Mode Terang aktif');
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

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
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
          const isCur = b === btn;
          b.classList.toggle('active', isCur);
          b.setAttribute('aria-pressed', isCur ? 'true' : 'false');
        });
        renderTrendSection();
      });
    });

    let resizeMapTimer = null;
    global.addEventListener('resize', () => {
      if (resizeMapTimer) {
        global.clearTimeout(resizeMapTimer);
      }
      resizeMapTimer = global.setTimeout(() => {
        SkyPulse.map.invalidateSize();
      }, 150);
    });

    el.toggleDashboardTableBtn.addEventListener('click', () => {
      const willOpen = el.dashboardTrendTableWrap.hidden;
      el.dashboardTrendTableWrap.hidden = !willOpen;
      el.toggleDashboardTableBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      el.toggleDashboardTableBtn.textContent = willOpen ? 'Sembunyikan Daftar' : 'Lihat Daftar Jam';
    });

    el.resetMapBtn.addEventListener('click', () => {
      SkyPulse.map.setLocation(
        state.location.latitude,
        state.location.longitude,
        formatLocationLabel(state.location),
        {
          preserveZoom: false,
          openPopup: true,
          weatherSummary: buildMarkerWeatherSummary()
        }
      );
      showToast(`Peta dipusatkan ke ${state.location.name}`);
    });

    el.fitAlertsMapBtn.addEventListener('click', () => {
      const fitted = SkyPulse.map.fitAlertBounds();
      if (fitted) {
        showToast('Menampilkan semua zona peringatan aktif BMKG');
      } else {
        showBanner('Belum ada zona poligon peringatan BMKG aktif yang termuat untuk ditampilkan di peta.', 'info');
        showToast('Belum ada zona peringatan aktif saat ini', 'warn');
      }
    });

    document.querySelectorAll('[data-map-layer]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-map-layer') === 'satellite' ? 'satellite' : 'street';
        SkyPulse.map.setLayerMode(mode);
        document.querySelectorAll('[data-map-layer]').forEach((b) => {
          const isCur = b === btn;
          b.classList.toggle('active', isCur);
          b.setAttribute('aria-pressed', isCur ? 'true' : 'false');
        });
      });
    });

    if (el.toggleMapExpandBtn) {
      el.toggleMapExpandBtn.addEventListener('click', () => {
        const expanded = el.heroWeatherCard.classList.toggle('is-map-expanded');
        el.toggleMapExpandBtn.textContent = expanded ? 'Normal' : 'Perbesar';
        el.toggleMapExpandBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        SkyPulse.map.invalidateSize();
      });
    }

    if (el.openForecast7dBtn) {
      el.openForecast7dBtn.addEventListener('click', () => {
        setActiveView('forecast');
        el.tabDailyBtn.click();
        global.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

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
      el.toggleHourlyTableBtn.textContent = willShow ? 'Sembunyikan Daftar' : 'Tampilkan Daftar';
    });

    el.toggleDailyTableBtn.addEventListener('click', () => {
      const willShow = el.dailyCardsWrap.hidden;
      el.dailyCardsWrap.hidden = !willShow;
      el.toggleDailyTableBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
      el.toggleDailyTableBtn.textContent = willShow ? 'Sembunyikan Kartu' : 'Tampilkan Kartu';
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
      showToast(
        state.settings.refreshMinutes === 0
          ? 'Pembaruan otomatis dimatikan'
          : `Pembaruan diatur tiap ${state.settings.refreshMinutes} menit`
      );
    });

    el.clearCacheBtn.addEventListener('click', () => {
      try {
        global.localStorage.removeItem(STORAGE_KEYS.WEATHER_CACHE);
        global.localStorage.removeItem(STORAGE_KEYS.ALERTS_CACHE);
        global.localStorage.removeItem(STORAGE_KEYS.CAP_DETAIL_CACHE);
        global.localStorage.removeItem(STORAGE_KEYS.RECENT);
      } catch (_) {
        // Abaikan kegagalan storage.
      }
      state.capDetailCache = {};
      state.recent = [];
      renderFavoritesAndRecent();
      showBanner('Cache cuaca dan riwayat pencarian berhasil dihapus.', 'info');
      showToast('Cache cuaca tersimpan berhasil dihapus');
    });

    el.resetSettingsBtn.addEventListener('click', () => {
      state.settings = { ...DEFAULT_SETTINGS };
      writeStorage(STORAGE_KEYS.SETTINGS, state.settings);
      applySettingsUI();
      scheduleAutoRefresh();
      renderAllWeatherViews();
      showBanner('Pengaturan dikembalikan ke setelan awal.', 'info');
      showToast('Pengaturan dikembalikan ke default');
    });

    global.addEventListener('online', () => {
      showBanner('Koneksi tersambung kembali — memperbarui cuaca dan peringatan terbaru...', 'info');
      refreshAll();
    });

    global.addEventListener('offline', () => {
      updateConnectionStatusUI();
      showBanner('Anda sedang offline — menampilkan data cuaca tersimpan jika tersedia.', 'warn');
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

    const mapReady = SkyPulse.map.init('map', state.location, {
      onPickLocation: handleMapPickLocation,
      onOpenForecast: () => {
        const section = document.getElementById('dashboardDailySection');
        if (section) {
          section.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          setActiveView('forecast');
        }
      }
    });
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
