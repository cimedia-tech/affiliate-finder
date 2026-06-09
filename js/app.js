/**
 * App Controller — Routing, event binding, initialization
 */

const App = (() => {
  let currentView = 'dashboard';
  let allPrograms = [];
  let filteredPrograms = [];
  let explorerViewMode = 'table';
  let sortBy = 'score';
  let sortDir = 'desc';
  let scanHistory = [];

  const filters = {
    search: '',
    category: 'all',
    network: 'all',
    commissionType: 'all',
    status: 'all',
    tier: 'all'
  };

  // ─── Initialization ────────────────────────────────────────
  async function init() {
    // Load data
    allPrograms = await DataLayer.loadPrograms();
    filteredPrograms = DataLayer.sortPrograms(allPrograms, sortBy, sortDir);

    // Render initial view
    navigate('dashboard');
    updateNavBadge();
    bindGlobalEvents();
  }

  // ─── Navigation ────────────────────────────────────────
  function navigate(view) {
    currentView = view;

    // Update nav
    document.querySelectorAll('.nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.view === view);
    });

    // Render view
    const main = document.getElementById('main-content');
    if (!main) return;

    switch (view) {
      case 'dashboard':
        main.innerHTML = `<div class="view active">${UI.renderDashboard(allPrograms)}</div>`;
        bindDashboardEvents();
        break;

      case 'explorer':
        applyFilters();
        main.innerHTML = `<div class="view active">${UI.renderExplorer(filteredPrograms, filters, explorerViewMode)}</div>`;
        bindExplorerEvents();
        break;

      case 'discovery':
        main.innerHTML = `<div class="view active">${UI.renderDiscovery(scanHistory)}</div>`;
        bindDiscoveryEvents();
        break;

      case 'analytics':
        main.innerHTML = `<div class="view active">${UI.renderAnalytics()}</div>`;
        // Render charts after DOM is ready
        requestAnimationFrame(() => {
          const stats = DataLayer.computeStats(allPrograms);
          ChartsModule.renderAll(allPrograms, stats);
        });
        break;
    }
  }

  function updateNavBadge() {
    const badge = document.getElementById('nav-badge-total');
    if (badge) badge.textContent = allPrograms.length;
  }

  // ─── Filter / Sort ────────────────────────────────────────
  function applyFilters() {
    filteredPrograms = DataLayer.filterPrograms(allPrograms, filters);
    filteredPrograms = DataLayer.sortPrograms(filteredPrograms, sortBy, sortDir);
  }

  function refreshExplorer() {
    applyFilters();
    const content = document.getElementById('explorer-content');
    if (content) {
      content.innerHTML = explorerViewMode === 'table'
        ? UI.renderExplorerTable(filteredPrograms)
        : UI.renderExplorerCards(filteredPrograms);
      bindTableEvents();
    }
  }

  // ─── Modal ────────────────────────────────────────
  function openModal(html) {
    const overlay = document.getElementById('modal-overlay');
    const modal = document.getElementById('modal-content');
    if (!overlay || !modal) return;
    modal.innerHTML = html;
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    bindModalEvents();
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  function openProgramDetail(programId) {
    const program = allPrograms.find(p => p.id === programId);
    if (!program) return;
    openModal(UI.renderDetailModal(program));
  }

  function openAddProgramForm() {
    openModal(UI.renderAddProgramForm());
    bindAddFormEvents();
  }

  // ─── Event Binding ────────────────────────────────────────
  function bindGlobalEvents() {
    // Nav clicks
    document.querySelectorAll('.nav-item').forEach(el => {
      el.addEventListener('click', () => navigate(el.dataset.view));
    });

    // Modal overlay click to close
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal();
      });
    }

    // Keyboard
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();

      // Skip shortcuts when typing in inputs
      const active = document.activeElement;
      const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT');
      if (isTyping) return;

      // Number keys 1-4 switch views
      const viewMap = { '1': 'dashboard', '2': 'explorer', '3': 'discovery', '4': 'analytics' };
      if (viewMap[e.key]) { navigate(viewMap[e.key]); return; }

      // "/" focuses the search input in Explorer
      if (e.key === '/') {
        e.preventDefault();
        if (currentView !== 'explorer') navigate('explorer');
        requestAnimationFrame(() => {
          const searchInput = document.getElementById('explorer-search');
          if (searchInput) searchInput.focus();
        });
      }
    });
  }

  function bindDashboardEvents() {
    // "View all" link
    document.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => navigate(el.dataset.nav));
    });

    // Program cards
    document.querySelectorAll('.program-card[data-program-id]').forEach(el => {
      el.addEventListener('click', () => openProgramDetail(el.dataset.programId));
    });

    // Category filter cards
    document.querySelectorAll('.category-card[data-filter-category]').forEach(el => {
      el.addEventListener('click', () => {
        filters.category = el.dataset.filterCategory;
        navigate('explorer');
      });
    });
  }

  function bindExplorerEvents() {
    // Search
    const searchInput = document.getElementById('explorer-search');
    if (searchInput) {
      let debounceTimer;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          filters.search = searchInput.value;
          refreshExplorer();
        }, 250);
      });
    }

    // Filter dropdowns
    ['filter-category', 'filter-network', 'filter-commission-type', 'filter-tier'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => {
        const key = {
          'filter-category': 'category',
          'filter-network': 'network',
          'filter-commission-type': 'commissionType',
          'filter-tier': 'tier'
        }[id];
        filters[key] = el.value;
        refreshExplorer();
      });
    });

    // View toggle
    document.querySelectorAll('.view-toggle__btn').forEach(btn => {
      btn.addEventListener('click', () => {
        explorerViewMode = btn.dataset.view;
        document.querySelectorAll('.view-toggle__btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        refreshExplorer();
      });
    });

    // Add program button
    const addBtn = document.getElementById('btn-add-program');
    if (addBtn) addBtn.addEventListener('click', openAddProgramForm);

    // Table events
    bindTableEvents();
  }

  function bindTableEvents() {
    // Sort headers
    document.querySelectorAll('.data-table th[data-sort]').forEach(th => {
      th.addEventListener('click', () => {
        const newSort = th.dataset.sort;
        if (sortBy === newSort) {
          sortDir = sortDir === 'desc' ? 'asc' : 'desc';
        } else {
          sortBy = newSort;
          sortDir = 'desc';
        }
        // Update sorted class
        document.querySelectorAll('.data-table th').forEach(h => h.classList.remove('sorted'));
        th.classList.add('sorted');
        th.querySelector('.sort-arrow').textContent = sortDir === 'desc' ? '▼' : '▲';
        refreshExplorer();
      });
    });

    // Row clicks
    document.querySelectorAll('.data-table tbody tr[data-program-id]').forEach(tr => {
      tr.addEventListener('click', () => openProgramDetail(tr.dataset.programId));
    });

    // Card clicks
    document.querySelectorAll('.program-card[data-program-id]').forEach(el => {
      el.addEventListener('click', () => openProgramDetail(el.dataset.programId));
    });
  }

  function bindModalEvents() {
    // Close buttons
    document.querySelectorAll('#modal-close, #modal-close-2').forEach(btn => {
      btn.addEventListener('click', closeModal);
    });

    // Save button in detail modal
    const saveBtn = document.getElementById('modal-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', async () => {
        const id = saveBtn.dataset.programId;
        const notes = document.getElementById('modal-notes')?.value || '';
        const status = document.getElementById('modal-status')?.value || 'discovered';

        try {
          await DataLayer.updateProgram(id, { notes, status });
          allPrograms = DataLayer.getPrograms();
          UI.showToast('Program updated', 'success');
          closeModal();
          navigate(currentView);
        } catch (err) {
          UI.showToast('Failed to save: ' + err.message, 'error');
        }
      });
    }

    // Delete button in detail modal
    const deleteBtn = document.getElementById('modal-delete');
    if (deleteBtn) {
      deleteBtn.addEventListener('click', async () => {
        const id = deleteBtn.dataset.programId;
        if (!confirm('Delete this program? This cannot be undone.')) return;
        try {
          await DataLayer.deleteProgram(id);
          allPrograms = DataLayer.getPrograms();
          updateNavBadge();
          UI.showToast('Program deleted', 'success');
          closeModal();
          navigate(currentView);
        } catch (err) {
          UI.showToast('Failed to delete: ' + err.message, 'error');
        }
      });
    }
  }

  function bindDiscoveryEvents() {
    const scanBtn = document.getElementById('btn-scan');
    const urlInput = document.getElementById('scan-url-input');

    if (scanBtn && urlInput) {
      const runScan = async () => {
        let url = urlInput.value.trim();
        if (!url) return;
        if (!url.startsWith('http')) url = 'https://' + url;

        // Show spinner
        const statusArea = document.getElementById('scan-status-area');
        if (statusArea) {
          statusArea.innerHTML = `
            <div class="scan-status">
              <div class="scan-status__spinner"></div>
              Scanning ${url} for affiliate programs...
            </div>
          `;
        }

        try {
          const result = await DataLayer.scanUrl(url);
          scanHistory.unshift(result);

          // Render result
          const resultsArea = document.getElementById('scan-results');
          if (resultsArea) {
            resultsArea.insertAdjacentHTML('afterbegin', UI.renderScanResult(result));
          }
          if (statusArea) statusArea.innerHTML = '';

          if (result.found) {
            UI.showToast('Affiliate program found!', 'success');
          } else {
            UI.showToast('No affiliate program detected', 'info');
          }

          // Bind add-to-database buttons
          document.querySelectorAll('[data-add-scanned]').forEach(btn => {
            btn.addEventListener('click', async () => {
              try {
                const scanData = JSON.parse(btn.dataset.addScanned);
                const newProgram = {
                  name: new URL(scanData.url || url).hostname.replace('www.', '') + ' Affiliate',
                  company: new URL(scanData.url || url).hostname.replace('www.', ''),
                  url: (scanData.details?.signupUrls || [])[0] || scanData.url || url,
                  website: url,
                  category: '',
                  network: (scanData.details?.networks || [])[0] || 'Direct',
                  commission: {
                    type: 'one-time',
                    rate: (scanData.details?.commissionRates || [])[0] || '',
                    rateValue: 0,
                    recurringMonths: 0,
                    minimumPayout: '',
                    paymentFrequency: 'monthly'
                  },
                  cookie: {
                    duration: parseInt((scanData.details?.cookieDuration || [])[0]) || 30,
                    unit: 'days',
                    type: 'last-click'
                  },
                  status: 'discovered',
                  tags: ['scraped'],
                  source: 'scraped'
                };

                await DataLayer.addProgram(newProgram);
                allPrograms = DataLayer.getPrograms();
                updateNavBadge();
                UI.showToast('Program added to database', 'success');
                btn.disabled = true;
                btn.textContent = '✓ Added';
              } catch (err) {
                UI.showToast('Failed to add: ' + err.message, 'error');
              }
            });
          });

        } catch (err) {
          if (statusArea) statusArea.innerHTML = '';
          UI.showToast('Scan failed: ' + err.message, 'error');
        }
      };

      scanBtn.addEventListener('click', runScan);
      urlInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') runScan();
      });
    }
  }

  function bindAddFormEvents() {
    const saveBtn = document.getElementById('btn-save-new-program');
    if (!saveBtn) return;

    saveBtn.addEventListener('click', async () => {
      const name = document.getElementById('add-name')?.value?.trim();
      if (!name) {
        UI.showToast('Program name is required', 'error');
        return;
      }

      const rateStr = document.getElementById('add-rate')?.value?.trim() || '';
      let rateValue = 0;
      let amount = null;
      if (rateStr.includes('%')) rateValue = parseFloat(rateStr);
      else if (rateStr.includes('$')) { amount = parseFloat(rateStr.replace('$', '')); rateValue = amount; }
      else rateValue = parseFloat(rateStr) || 0;

      const tagsStr = document.getElementById('add-tags')?.value?.trim() || '';
      const tags = tagsStr ? tagsStr.split(',').map(t => t.trim().toLowerCase()).filter(Boolean) : [];

      const program = {
        name,
        company: document.getElementById('add-company')?.value?.trim() || '',
        url: document.getElementById('add-url')?.value?.trim() || '',
        website: document.getElementById('add-website')?.value?.trim() || '',
        category: document.getElementById('add-category')?.value || '',
        network: document.getElementById('add-network')?.value || 'Direct',
        commission: {
          type: document.getElementById('add-comm-type')?.value || 'one-time',
          rate: rateStr,
          rateValue,
          amount,
          recurringMonths: null,
          minimumPayout: '',
          paymentFrequency: 'monthly'
        },
        cookie: {
          duration: parseInt(document.getElementById('add-cookie')?.value) || 30,
          unit: 'days',
          type: 'last-click'
        },
        metrics: { epc: null, conversionRate: null, averageOrderValue: null, customerLTV: null },
        qualitySignals: {
          brandReputation: 5, productQuality: 5, affiliateSupport: 5,
          creativeAssets: false, dedicatedManager: false, publicReviews: null
        },
        status: 'discovered',
        tags,
        notes: document.getElementById('add-notes')?.value?.trim() || '',
        source: 'manual'
      };

      try {
        await DataLayer.addProgram(program);
        allPrograms = DataLayer.getPrograms();
        updateNavBadge();
        closeModal();
        UI.showToast(`${name} added successfully`, 'success');
        navigate(currentView);
      } catch (err) {
        UI.showToast('Failed to add program: ' + err.message, 'error');
      }
    });

    // Also bind close on the cancel button
    const closeBtn2 = document.getElementById('modal-close-2');
    if (closeBtn2) closeBtn2.addEventListener('click', closeModal);
  }

  return { init, navigate };
})();

// ─── Bootstrap ────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => App.init());
