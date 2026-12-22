(function (global) {
  'use strict';

  const SkyPulse = (global.SkyPulse = global.SkyPulse || {});

  let mapInstance = null;
  let locationMarker = null;
  let alertsLayerGroup = null;
  const alertLayerGroupsById = {};

  function buildLocationPopupNode(label, lat, lon) {
    const wrap = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = label || 'Kota Terpilih';
    const coords = document.createElement('div');
    coords.style.fontSize = '12px';
    coords.style.marginTop = '2px';
    coords.textContent = `Koordinat: ${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    wrap.appendChild(title);
    wrap.appendChild(coords);
    return wrap;
  }

  function buildAlertPopupNode(alert) {
    const wrap = document.createElement('div');
    wrap.style.maxWidth = '240px';

    const title = document.createElement('strong');
    title.textContent = alert.title || 'Peringatan Cuaca BMKG';
    wrap.appendChild(title);

    if (alert.detail && alert.detail.areaDesc) {
      const area = document.createElement('div');
      area.style.marginTop = '4px';
      area.style.fontSize = '12px';
      area.textContent = `Wilayah: ${alert.detail.areaDesc}`;
      wrap.appendChild(area);
    }

    if (alert.detail && (alert.detail.effective || alert.detail.expires)) {
      const windowEl = document.createElement('div');
      windowEl.style.marginTop = '4px';
      windowEl.style.fontSize = '12px';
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
      desc.style.margin = '6px 0 0';
      desc.style.fontSize = '12px';
      desc.textContent =
        summaryText.length > 180 ? `${summaryText.slice(0, 177)}...` : summaryText;
      wrap.appendChild(desc);
    }

    return wrap;
  }

  function init(containerId, location) {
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

    const lat = location ? location.latitude : -6.21462;
    const lon = location ? location.longitude : 106.84513;

    mapInstance = global.L.map(container, {
      zoomControl: false
    }).setView([lat, lon], 10);

    global.L.control.zoom({ position: 'bottomright' }).addTo(mapInstance);

    const isFileProtocol = global.location && global.location.protocol === 'file:';
    const tileUrl = isFileProtocol
      ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
      : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    const tileAttribution = isFileProtocol
      ? 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ'
      : '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

    global.L.tileLayer(tileUrl, {
      maxZoom: 18,
      attribution: tileAttribution,
      referrerPolicy: 'strict-origin-when-cross-origin'
    }).addTo(mapInstance);

    alertsLayerGroup = global.L.layerGroup().addTo(mapInstance);
    locationMarker = global.L.marker([lat, lon]).addTo(mapInstance);
    locationMarker.bindPopup(buildLocationPopupNode(location ? location.name : 'Jakarta', lat, lon));

    return true;
  }

  function setLocation(lat, lon, label) {
    if (!mapInstance) {
      return;
    }
    mapInstance.closePopup();
    mapInstance.setView([lat, lon], 10, { animate: true });
    if (locationMarker) {
      locationMarker.setLatLng([lat, lon]);
      locationMarker.bindPopup(buildLocationPopupNode(label, lat, lon));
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
          fillOpacity: 0.28
        });
        poly.bindPopup(buildAlertPopupNode(alert), {
          maxWidth: 240,
          autoPanPaddingTopLeft: [16, 20],
          autoPanPaddingBottomRight: [54, 24]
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
        const popup = targetLayer.getPopup && targetLayer.getPopup();
        if (popup) {
          popup.options.maxWidth = isNarrow ? 205 : 240;
          popup.options.autoPanPaddingBottomRight = isNarrow ? [54, 24] : [24, 24];
        }
        global.setTimeout(() => {
          targetLayer.openPopup(bounds.getCenter());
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
    setLocation,
    renderAlertPolygons,
    focusAlert,
    fitAlertBounds,
    invalidateSize
  };
})(window);
