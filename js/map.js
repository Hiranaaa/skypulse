(function (global) {
  'use strict';

  const SkyPulse = (global.SkyPulse = global.SkyPulse || {});

  let mapInstance = null;
  let mapContainerEl = null;
  let locationMarker = null;
  let alertsLayerGroup = null;
  let streetLayer = null;
  let satelliteLayer = null;
  let activeLayerMode = 'street';
  const alertLayerGroupsById = {};
  let mapHandlers = {};

  function buildLocationPopupNode(label, lat, lon, weatherSummary) {
    const wrap = document.createElement('div');
    wrap.className = 'map-pin-popup';

    const title = document.createElement('strong');
    title.className = 'map-popup-title';
    title.textContent = label || 'Titik Terpilih';
    wrap.appendChild(title);

    const coords = document.createElement('div');
    coords.className = 'map-popup-coords';
    coords.textContent = `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`;
    wrap.appendChild(coords);

    if (weatherSummary) {
      const weatherBox = document.createElement('div');
      weatherBox.className = 'map-popup-weather';

      const mainLine = document.createElement('div');
      mainLine.className = 'map-popup-temp';
      mainLine.textContent = `${weatherSummary.tempText} • ${weatherSummary.conditionText}`;
      weatherBox.appendChild(mainLine);

      const metaLine = document.createElement('div');
      metaLine.className = 'map-popup-meta';
      metaLine.textContent = `Lembap ${weatherSummary.humidityText} • Angin ${weatherSummary.windText} • Hujan ${weatherSummary.rainProbText}`;
      weatherBox.appendChild(metaLine);

      if (weatherSummary.dailyRangeText) {
        const rangeLine = document.createElement('div');
        rangeLine.className = 'map-popup-meta';
        rangeLine.textContent = weatherSummary.dailyRangeText;
        weatherBox.appendChild(rangeLine);
      }

      wrap.appendChild(weatherBox);

      if (typeof mapHandlers.onOpenForecast === 'function') {
        const forecastBtn = document.createElement('button');
        forecastBtn.type = 'button';
        forecastBtn.className = 'btn btn-primary btn-sm map-popup-btn';
        forecastBtn.textContent = 'Prakiraan 7 Hari ↓';
        forecastBtn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          mapHandlers.onOpenForecast();
        });
        wrap.appendChild(forecastBtn);
      }
    } else {
      const hint = document.createElement('div');
      hint.className = 'map-popup-meta';
      hint.textContent = 'Klik atau seret pin ke titik mana saja untuk melihat cuacanya.';
      wrap.appendChild(hint);
    }

    return wrap;
  }

  function buildAlertPopupNode(alert) {
    const wrap = document.createElement('div');
    wrap.className = 'map-pin-popup';

    const title = document.createElement('strong');
    title.className = 'map-popup-title';
    title.textContent = alert.title || 'Peringatan Cuaca BMKG';
    wrap.appendChild(title);

    if (alert.detail && alert.detail.areaDesc) {
      const area = document.createElement('div');
      area.className = 'map-popup-coords';
      area.textContent = `Wilayah: ${alert.detail.areaDesc}`;
      wrap.appendChild(area);
    }

    if (alert.detail && (alert.detail.effective || alert.detail.expires)) {
      const windowEl = document.createElement('div');
      windowEl.className = 'map-popup-meta';
      const eff = alert.detail.effective ? alert.detail.effective.slice(11, 16) : '--:--';
      const exp = alert.detail.expires ? alert.detail.expires.slice(11, 16) : '--:--';
      windowEl.textContent = `Berlaku: ${eff} – ${exp}`;
      wrap.appendChild(windowEl);
    }

    const rawSummary =
      (alert.detail && alert.detail.description) || alert.description || '';
    const summaryText =
      SkyPulse.api && SkyPulse.api.formatReadableBmkgText
        ? SkyPulse.api.formatReadableBmkgText(rawSummary)
        : rawSummary;
    if (summaryText) {
      const desc = document.createElement('p');
      desc.className = 'map-popup-desc';
      desc.textContent =
        summaryText.length > 150 ? `${summaryText.slice(0, 147)}...` : summaryText;
      wrap.appendChild(desc);
    }

    if (typeof mapHandlers.onPickLocation === 'function') {
      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'btn btn-secondary btn-sm map-popup-btn';
      inspectBtn.textContent = 'Cek Cuaca di Titik Ini';
      inspectBtn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const center = wrap._clickedLatLng;
        if (center) {
          mapHandlers.onPickLocation(center.lat, center.lng);
        }
      });
      wrap.appendChild(inspectBtn);
    }

    return wrap;
  }

  function init(containerId, location, handlers) {
    mapHandlers = handlers || {};
    if (typeof global.L === 'undefined') {
      return false;
    }
    if (mapInstance) {
      return true;
    }

    const container = document.getElementById(containerId);
    if (!container) {
      return false;
    }
    mapContainerEl = container;

    const lat = location ? location.latitude : -6.21462;
    const lon = location ? location.longitude : 106.84513;

    mapInstance = global.L.map(container, {
      zoomControl: false
    }).setView([lat, lon], 10);

    global.L.control.zoom({ position: 'bottomright' }).addTo(mapInstance);

    const isFileProtocol = global.location && global.location.protocol === 'file:';
    const streetUrl = isFileProtocol
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const streetAttr = isFileProtocol
      ? 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
      : '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

    streetLayer = global.L.tileLayer(streetUrl, {
      maxZoom: 18,
      attribution: streetAttr,
      referrerPolicy: 'strict-origin-when-cross-origin'
    });

    const satImagery = global.L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 18,
        attribution: 'Imagery &copy; Esri'
      }
    );
    const satLabels = global.L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 18,
        attribution: ''
      }
    );
    satelliteLayer = global.L.layerGroup([satImagery, satLabels]);

    streetLayer.addTo(mapInstance);

    alertsLayerGroup = global.L.layerGroup().addTo(mapInstance);
    locationMarker = global.L.marker([lat, lon], { draggable: true }).addTo(mapInstance);
    locationMarker.bindPopup(
      buildLocationPopupNode(location ? location.name : 'Jakarta', lat, lon, null),
      { maxWidth: 250 }
    );

    locationMarker.on('dragend', () => {
      const pos = locationMarker.getLatLng();
      if (pos && typeof mapHandlers.onPickLocation === 'function') {
        mapHandlers.onPickLocation(pos.lat, pos.lng);
      }
    });

    mapInstance.on('click', (event) => {
      if (event && event.latlng && typeof mapHandlers.onPickLocation === 'function') {
        mapHandlers.onPickLocation(event.latlng.lat, event.latlng.lng);
      }
    });

    return true;
  }

  function setLayerMode(mode) {
    const next = mode === 'satellite' ? 'satellite' : 'street';
    activeLayerMode = next;
    if (mapContainerEl) {
      mapContainerEl.classList.toggle('is-satellite', next === 'satellite');
    }
    if (!mapInstance || !streetLayer || !satelliteLayer) {
      return;
    }
    if (next === 'satellite') {
      if (mapInstance.hasLayer(streetLayer)) {
        mapInstance.removeLayer(streetLayer);
      }
      if (!mapInstance.hasLayer(satelliteLayer)) {
        satelliteLayer.addTo(mapInstance);
      }
    } else {
      if (mapInstance.hasLayer(satelliteLayer)) {
        mapInstance.removeLayer(satelliteLayer);
      }
      if (!mapInstance.hasLayer(streetLayer)) {
        streetLayer.addTo(mapInstance);
      }
    }
  }

  function setLocation(lat, lon, label, options) {
    if (!mapInstance) {
      return;
    }
    const opts = options || {};
    if (!opts.keepPopup) {
      mapInstance.closePopup();
    }
    const targetZoom = opts.preserveZoom ? Math.max(mapInstance.getZoom(), 9) : 10;
    mapInstance.setView([lat, lon], targetZoom, { animate: true });
    if (locationMarker) {
      locationMarker.setLatLng([lat, lon]);
      const popupNode = buildLocationPopupNode(label, lat, lon, opts.weatherSummary || null);
      locationMarker.bindPopup(popupNode, { maxWidth: 250 });
      if (opts.openPopup) {
        locationMarker.openPopup();
      }
    }
  }

  function updateMarkerWeather(label, lat, lon, weatherSummary, openPopup) {
    if (!mapInstance || !locationMarker) {
      return;
    }
    const wasOpen = locationMarker.isPopupOpen && locationMarker.isPopupOpen();
    locationMarker.setLatLng([lat, lon]);
    locationMarker.bindPopup(buildLocationPopupNode(label, lat, lon, weatherSummary), {
      maxWidth: 250
    });
    if (openPopup || wasOpen) {
      locationMarker.openPopup();
    }
  }

  function renderAlertPolygons(alerts) {
    if (!mapInstance || !alertsLayerGroup) {
      return;
    }
    alertsLayerGroup.clearLayers();
    Object.keys(alertLayerGroupsById).forEach((key) => {
      delete alertLayerGroupsById[key];
    });

    if (!Array.isArray(alerts)) {
      return;
    }

    alerts.forEach((alert) => {
      if (!alert.detail || !Array.isArray(alert.detail.polygons) || alert.detail.polygons.length === 0) {
        return;
      }

      const isSevere =
        alert.detail.severity === 'Severe' ||
        alert.detail.severity === 'Extreme' ||
        alert.detail.urgency === 'Immediate';
      const strokeColor = isSevere ? '#D84315' : '#FF8C00';
      const group = global.L.featureGroup();

      alert.detail.polygons.forEach((latLngs) => {
        const poly = global.L.polygon(latLngs, {
          color: strokeColor,
          weight: 2,
          opacity: 0.9,
          fillColor: '#FF8C00',
          fillOpacity: 0.25
        });
        const popupNode = buildAlertPopupNode(alert);
        poly.bindPopup(popupNode, {
          maxWidth: 245,
          autoPanPaddingTopLeft: [16, 20],
          autoPanPaddingBottomRight: [54, 24]
        });
        poly.on('click', (ev) => {
          if (global.L && global.L.DomEvent) {
            global.L.DomEvent.stopPropagation(ev);
          }
          popupNode._clickedLatLng = ev.latlng || null;
          poly.openPopup(ev.latlng);
        });
        poly.addTo(group);
      });

      group.addTo(alertsLayerGroup);
      alertLayerGroupsById[alert.id] = group;
    });
  }

  function focusAlert(alertId) {
    if (!mapInstance || !alertLayerGroupsById[alertId]) {
      return false;
    }
    const group = alertLayerGroupsById[alertId];
    const bounds = group.getBounds();
    if (bounds && bounds.isValid()) {
      mapInstance.invalidateSize();
      mapInstance.closePopup();
      const mapContainer = mapInstance.getContainer();
      const mapHeight = mapContainer.clientHeight || 360;
      const mapWidth = mapContainer.clientWidth || 600;
      const isNarrow = mapWidth < 420;
      const topPad = mapHeight < 300 ? 120 : 150;
      mapInstance.fitBounds(bounds, {
        paddingTopLeft: [isNarrow ? 16 : 24, topPad],
        paddingBottomRight: [isNarrow ? 54 : 24, 24],
        maxZoom: 11,
        animate: false
      });
      const layers = group.getLayers();
      if (layers.length > 0 && typeof layers[0].openPopup === 'function') {
        const targetLayer = layers[0];
        const center = bounds.getCenter();
        const popup = targetLayer.getPopup && targetLayer.getPopup();
        if (popup) {
          popup.options.maxWidth = isNarrow ? 205 : 245;
          popup.options.autoPanPaddingBottomRight = isNarrow ? [54, 24] : [24, 24];
          const content = popup.getContent && popup.getContent();
          if (content && typeof content === 'object') {
            content._clickedLatLng = center;
          }
        }
        global.setTimeout(() => {
          targetLayer.openPopup(center);
        }, 40);
      }
      return true;
    }
    return false;
  }

  function fitAlertBounds() {
    if (!mapInstance) {
      return false;
    }
    mapInstance.closePopup();
    const groups = Object.values(alertLayerGroupsById);
    if (groups.length === 0) {
      return false;
    }
    const combined = global.L.featureGroup(groups);
    const bounds = combined.getBounds();
    if (bounds && bounds.isValid()) {
      mapInstance.fitBounds(bounds, { padding: [24, 24], maxZoom: 8 });
      return true;
    }
    return false;
  }

  function invalidateSize() {
    if (mapInstance) {
      global.setTimeout(() => {
        mapInstance.invalidateSize();
      }, 60);
    }
  }

  SkyPulse.map = {
    init,
    setLayerMode,
    setLocation,
    updateMarkerWeather,
    renderAlertPolygons,
    focusAlert,
    fitAlertBounds,
    invalidateSize,
    getLayerMode: () => activeLayerMode
  };
})(window);
