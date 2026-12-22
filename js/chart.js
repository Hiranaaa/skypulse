(function (global) {
  'use strict';

  const SkyPulse = (global.SkyPulse = global.SkyPulse || {});
  const instances = {};

  function getPalette(isDark) {
    return {
      text: isDark ? '#E2E8F0' : '#212121',
      muted: isDark ? '#94A3B8' : '#546E7A',
      grid: isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(69, 90, 100, 0.12)',
      tempLine: isDark ? '#38BDF8' : '#0277BD',
      tempFill: isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(2, 119, 189, 0.14)',
      lowLine: isDark ? '#93C5FD' : '#42A5F5',
      maxLine: isDark ? '#FFB74D' : '#E65100',
      rainBar: isDark ? 'rgba(96, 165, 250, 0.35)' : 'rgba(66, 165, 245, 0.35)',
      rainBorder: isDark ? '#60A5FA' : '#1E88E5'
    };
  }

  function destroyChart(canvasId) {
    if (instances[canvasId]) {
      instances[canvasId].destroy();
      delete instances[canvasId];
    }
  }

  function formatHourLabel(isoTime, includeDay) {
    if (!isoTime) {
      return '';
    }
    const parts = isoTime.split('T');
    if (parts.length !== 2) {
      return isoTime;
    }
    if (!includeDay) {
      return parts[1].slice(0, 5);
    }
    const dateParts = parts[0].split('-');
    return `${dateParts[1]}/${dateParts[2]} ${parts[1].slice(0, 5)}`;
  }

  function formatDayLabel(isoDate) {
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

  function createOrReplaceChart(canvasId, config) {
    if (typeof global.Chart === 'undefined') {
      return false;
    }
    const canvas = document.getElementById(canvasId);
    if (!canvas) {
      return false;
    }
    destroyChart(canvasId);
    instances[canvasId] = new global.Chart(canvas.getContext('2d'), config);
    return true;
  }

  function renderHourlyComboChart(canvasId, hourlyItems, unit, isDark, includeDayLabel) {
    const api = SkyPulse.api;
    const palette = getPalette(isDark);
    const unitSymbol = unit === 'fahrenheit' ? '°F' : '°C';

    const labels = hourlyItems.map((item) => formatHourLabel(item.time, includeDayLabel));
    const temps = hourlyItems.map((item) => {
      const converted = api.toDisplayTemp(item.temperature, unit);
      return converted === null ? null : Number(converted.toFixed(1));
    });
    const rainProbs = hourlyItems.map((item) =>
      typeof item.precipitationProbability === 'number' ? item.precipitationProbability : 0
    );

    return createOrReplaceChart(canvasId, {
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: `Suhu (${unitSymbol})`,
            data: temps,
            borderColor: palette.tempLine,
            backgroundColor: palette.tempFill,
            fill: true,
            tension: 0.35,
            pointRadius: hourlyItems.length > 24 ? 2 : 3,
            pointHoverRadius: 5,
            yAxisID: 'yTemp'
          },
          {
            type: 'bar',
            label: 'Peluang Hujan (%)',
            data: rainProbs,
            backgroundColor: palette.rainBar,
            borderColor: palette.rainBorder,
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'yRain'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            labels: {
              color: palette.text,
              usePointStyle: true
            }
          },
          tooltip: {
            callbacks: {
              label(ctx) {
                if (ctx.datasetIndex === 0) {
                  return `${ctx.dataset.label}: ${ctx.parsed.y}${unitSymbol}`;
                }
                return `${ctx.dataset.label}: ${ctx.parsed.y}%`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: {
              color: palette.muted,
              maxRotation: 0,
              autoSkip: true,
              maxTicksLimit: hourlyItems.length > 24 ? 10 : 8
            },
            grid: {
              color: palette.grid
            }
          },
          yTemp: {
            type: 'linear',
            position: 'left',
            ticks: {
              color: palette.muted,
              callback(value) {
                return `${value}${unitSymbol}`;
              }
            },
            grid: {
              color: palette.grid
            }
          },
          yRain: {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 100,
            ticks: {
              color: palette.muted,
              callback(value) {
                return `${value}%`;
              }
            },
            grid: {
              drawOnChartArea: false
            }
          }
        }
      }
    });
  }

  function renderDailyChart(canvasId, dailyItems, unit, isDark) {
    const api = SkyPulse.api;
    const palette = getPalette(isDark);
    const unitSymbol = unit === 'fahrenheit' ? '°F' : '°C';

    const labels = dailyItems.map((d) => formatDayLabel(d.date));
    const maxTemps = dailyItems.map((d) => {
      const converted = api.toDisplayTemp(d.tempMax, unit);
      return converted === null ? null : Number(converted.toFixed(1));
    });
    const minTemps = dailyItems.map((d) => {
      const converted = api.toDisplayTemp(d.tempMin, unit);
      return converted === null ? null : Number(converted.toFixed(1));
    });
    const rainProbs = dailyItems.map((d) =>
      typeof d.precipitationProbMax === 'number' ? d.precipitationProbMax : 0
    );

    return createOrReplaceChart(canvasId, {
      data: {
        labels,
        datasets: [
          {
            type: 'line',
            label: `Tertinggi (${unitSymbol})`,
            data: maxTemps,
            borderColor: palette.maxLine,
            backgroundColor: palette.maxLine,
            tension: 0.3,
            pointRadius: 4,
            yAxisID: 'yTemp'
          },
          {
            type: 'line',
            label: `Terendah (${unitSymbol})`,
            data: minTemps,
            borderColor: palette.lowLine,
            backgroundColor: palette.lowLine,
            tension: 0.3,
            pointRadius: 4,
            yAxisID: 'yTemp'
          },
          {
            type: 'bar',
            label: 'Peluang Hujan Maks (%)',
            data: rainProbs,
            backgroundColor: palette.rainBar,
            borderColor: palette.rainBorder,
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'yRain'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            labels: {
              color: palette.text,
              usePointStyle: true
            }
          }
        },
        scales: {
          x: {
            ticks: { color: palette.muted },
            grid: { color: palette.grid }
          },
          yTemp: {
            type: 'linear',
            position: 'left',
            ticks: {
              color: palette.muted,
              callback(value) {
                return `${value}${unitSymbol}`;
              }
            },
            grid: { color: palette.grid }
          },
          yRain: {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 100,
            ticks: {
              color: palette.muted,
              callback(value) {
                return `${value}%`;
              }
            },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });
  }

  SkyPulse.charts = {
    renderHourlyComboChart,
    renderDailyChart,
    destroyChart
  };
})(window);
