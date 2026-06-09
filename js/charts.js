/**
 * Charts Module — Chart.js based analytics visualizations
 * Uses Chart.js loaded via CDN in index.html
 */

const ChartsModule = (() => {
  const chartInstances = {};

  // Shared chart.js defaults
  const COLORS = {
    gold: '#f0b429',
    emerald: '#10b981',
    sky: '#38bdf8',
    rose: '#f43f5e',
    violet: '#a78bfa',
    amber: '#fbbf24',
    teal: '#2dd4bf',
    pink: '#ec4899',
    lime: '#84cc16',
    indigo: '#818cf8'
  };

  const PALETTE = Object.values(COLORS);

  const COMMON_OPTIONS = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          color: '#8b949e',
          font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
          padding: 16,
          usePointStyle: true,
          pointStyleWidth: 8
        }
      },
      tooltip: {
        backgroundColor: '#1c2230',
        titleColor: '#e6edf3',
        bodyColor: '#8b949e',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        cornerRadius: 8,
        padding: 12,
        titleFont: { family: "'Plus Jakarta Sans', sans-serif", weight: 600, size: 13 },
        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
        displayColors: true,
        boxPadding: 4
      }
    }
  };

  function destroyChart(id) {
    if (chartInstances[id]) {
      chartInstances[id].destroy();
      delete chartInstances[id];
    }
  }

  /**
   * Score distribution histogram
   */
  function renderScoreDistribution(canvasId, programs) {
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const buckets = Array(10).fill(0);
    programs.forEach(p => {
      const score = p.scoring?.overallScore ?? 0;
      const idx = Math.min(Math.floor(score / 10), 9);
      buckets[idx]++;
    });

    const labels = ['0-9', '10-19', '20-29', '30-39', '40-49', '50-59', '60-69', '70-79', '80-89', '90-100'];
    const bgColors = labels.map((_, i) => {
      if (i >= 8) return COLORS.gold;
      if (i >= 6) return COLORS.emerald;
      if (i >= 4) return COLORS.sky;
      return '#6b7280';
    });

    chartInstances[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Programs',
          data: buckets,
          backgroundColor: bgColors.map(c => c + '99'),
          borderColor: bgColors,
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.7
        }]
      },
      options: {
        ...COMMON_OPTIONS,
        plugins: {
          ...COMMON_OPTIONS.plugins,
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#6e7681', font: { family: "'JetBrains Mono', monospace", size: 10 } }
          },
          y: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: {
              color: '#6e7681',
              font: { family: "'JetBrains Mono', monospace", size: 10 },
              stepSize: 1,
              beginAtZero: true
            }
          }
        }
      }
    });
  }

  /**
   * Category breakdown bar chart
   */
  function renderCategoryBreakdown(canvasId, stats) {
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const data = stats.byCategory || {};
    const sorted = Object.entries(data).sort((a, b) => b[1] - a[1]);
    const labels = sorted.map(([k]) => k);
    const values = sorted.map(([, v]) => v);

    chartInstances[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Programs',
          data: values,
          backgroundColor: PALETTE.slice(0, labels.length).map(c => c + '88'),
          borderColor: PALETTE.slice(0, labels.length),
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.65
        }]
      },
      options: {
        ...COMMON_OPTIONS,
        indexAxis: 'y',
        plugins: {
          ...COMMON_OPTIONS.plugins,
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#6e7681', font: { family: "'JetBrains Mono', monospace", size: 10 }, stepSize: 1 }
          },
          y: {
            grid: { display: false },
            ticks: { color: '#8b949e', font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 } }
          }
        }
      }
    });
  }

  /**
   * Commission type donut chart
   */
  function renderCommissionTypes(canvasId, stats) {
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const data = stats.byCommType || {};
    const labels = Object.keys(data).map(k => k.charAt(0).toUpperCase() + k.slice(1));
    const values = Object.values(data);
    const typeColors = {
      recurring: COLORS.emerald,
      'one-time': COLORS.sky,
      tiered: COLORS.violet,
      hybrid: COLORS.gold,
      unknown: '#6b7280'
    };
    const bgColors = Object.keys(data).map(k => (typeColors[k] || '#6b7280') + 'bb');
    const borderColors = Object.keys(data).map(k => typeColors[k] || '#6b7280');

    chartInstances[canvasId] = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        ...COMMON_OPTIONS,
        cutout: '62%',
        plugins: {
          ...COMMON_OPTIONS.plugins,
          legend: {
            ...COMMON_OPTIONS.plugins.legend,
            position: 'bottom'
          }
        }
      }
    });
  }

  /**
   * Network distribution pie chart
   */
  function renderNetworkDistribution(canvasId, stats) {
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const data = stats.byNetwork || {};
    const sorted = Object.entries(data).sort((a, b) => b[1] - a[1]);
    const labels = sorted.map(([k]) => k);
    const values = sorted.map(([, v]) => v);

    chartInstances[canvasId] = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: PALETTE.slice(0, labels.length).map(c => c + 'aa'),
          borderColor: PALETTE.slice(0, labels.length),
          borderWidth: 2,
          hoverOffset: 8
        }]
      },
      options: {
        ...COMMON_OPTIONS,
        cutout: '55%',
        plugins: {
          ...COMMON_OPTIONS.plugins,
          legend: {
            ...COMMON_OPTIONS.plugins.legend,
            position: 'bottom'
          }
        }
      }
    });
  }

  /**
   * Top programs by earning potential (horizontal bar)
   */
  function renderTopEarners(canvasId, programs) {
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const sorted = [...programs]
      .sort((a, b) => (b.scoring?.overallScore ?? 0) - (a.scoring?.overallScore ?? 0))
      .slice(0, 10);

    const labels = sorted.map(p => p.name);
    const values = sorted.map(p => p.scoring?.overallScore ?? 0);
    const bgColors = values.map(v => {
      if (v >= 80) return COLORS.gold + 'aa';
      if (v >= 60) return COLORS.emerald + 'aa';
      if (v >= 40) return COLORS.sky + 'aa';
      return '#6b7280aa';
    });
    const borderColors = values.map(v => {
      if (v >= 80) return COLORS.gold;
      if (v >= 60) return COLORS.emerald;
      if (v >= 40) return COLORS.sky;
      return '#6b7280';
    });

    chartInstances[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Score',
          data: values,
          backgroundColor: bgColors,
          borderColor: borderColors,
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.6
        }]
      },
      options: {
        ...COMMON_OPTIONS,
        indexAxis: 'y',
        plugins: {
          ...COMMON_OPTIONS.plugins,
          legend: { display: false }
        },
        scales: {
          x: {
            max: 100,
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#6e7681', font: { family: "'JetBrains Mono', monospace", size: 10 } }
          },
          y: {
            grid: { display: false },
            ticks: {
              color: '#8b949e',
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
              crossAlign: 'far'
            }
          }
        }
      }
    });
  }

  /**
   * Cookie duration distribution
   */
  function renderCookieDistribution(canvasId, programs) {
    destroyChart(canvasId);
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    const buckets = { '< 14 days': 0, '14-29 days': 0, '30-59 days': 0, '60-89 days': 0, '90+ days': 0, 'Lifetime': 0 };
    programs.forEach(p => {
      const d = p.cookie?.duration ?? 0;
      if (d >= 365) buckets['Lifetime']++;
      else if (d >= 90) buckets['90+ days']++;
      else if (d >= 60) buckets['60-89 days']++;
      else if (d >= 30) buckets['30-59 days']++;
      else if (d >= 14) buckets['14-29 days']++;
      else buckets['< 14 days']++;
    });

    const labels = Object.keys(buckets);
    const values = Object.values(buckets);
    const colors = [COLORS.rose, '#6b7280', COLORS.sky, COLORS.teal, COLORS.emerald, COLORS.gold];

    chartInstances[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Programs',
          data: values,
          backgroundColor: colors.map(c => c + '88'),
          borderColor: colors,
          borderWidth: 1,
          borderRadius: 6,
          barPercentage: 0.65
        }]
      },
      options: {
        ...COMMON_OPTIONS,
        plugins: {
          ...COMMON_OPTIONS.plugins,
          legend: { display: false }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#6e7681', font: { family: "'Plus Jakarta Sans', sans-serif", size: 10 } }
          },
          y: {
            grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
            ticks: { color: '#6e7681', font: { family: "'JetBrains Mono', monospace", size: 10 }, stepSize: 1 }
          }
        }
      }
    });
  }

  /**
   * Render all analytics charts
   */
  function renderAll(programs, stats) {
    renderScoreDistribution('chart-score-dist', programs);
    renderCategoryBreakdown('chart-categories', stats);
    renderCommissionTypes('chart-commission-types', stats);
    renderNetworkDistribution('chart-networks', stats);
    renderTopEarners('chart-top-earners', programs);
    renderCookieDistribution('chart-cookie-dist', programs);
  }

  return { renderAll, renderScoreDistribution, renderCategoryBreakdown,
           renderCommissionTypes, renderNetworkDistribution,
           renderTopEarners, renderCookieDistribution };
})();
