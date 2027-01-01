/**
 * UI Rendering Module — Builds all views for the dashboard
 */

const UI = (() => {

  const CATEGORY_ICONS = {
    'SaaS':              '⚡',
    'Hosting':           '🖥️',
    'Finance':           '💰',
    'Education':         '🎓',
    'E-commerce':        '🛒',
    'Marketing':         '📣',
    'Travel & Luxury':   '✈️',
    'Health & Wellness':  '💪'
  };

  // ─── Dashboard View ────────────────────────────────────────
  function renderDashboard(programs) {
    const stats = DataLayer.computeStats(programs);
    const topPrograms = [...programs]
      .sort((a, b) => (b.scoring?.overallScore ?? 0) - (a.scoring?.overallScore ?? 0))
      .slice(0, 6);

    const recCount = programs.filter(p => p.commission?.type === 'recurring' || p.commission?.type === 'hybrid').length;
    // Only average percentage-based commissions (not flat dollar amounts)
    const pctPrograms = programs.filter(p => p.commission?.rateValue && p.commission.rateValue <= 100);
    const avgPctComm = pctPrograms.length ? Math.round(pctPrograms.reduce((s, p) => s + p.commission.rateValue, 0) / pctPrograms.length) : 0;
    // Find the highest single-payout program
    const topDollar = programs.filter(p => p.commission?.amount).sort((a, b) => (b.commission.amount || 0) - (a.commission.amount || 0))[0];
    const topDollarDisplay = topDollar ? `$${topDollar.commission.amount.toLocaleString()}` : '—';

    return `
      <div class="view-header">
        <h1 class="view-header__title">Dashboard</h1>
        <p class="view-header__subtitle">Overview of your affiliate program portfolio</p>
      </div>

      <!-- Hero Stats -->
      <div class="stats-grid">
        <div class="stat-card stagger-in">
          <div class="stat-card__label">Total Programs</div>
          <div class="stat-card__value stat-card__value--sky">${stats.total}</div>
          <div class="stat-card__detail">across ${Object.keys(stats.byCategory).length} categories</div>
        </div>
        <div class="stat-card stagger-in">
          <div class="stat-card__label">Average Score</div>
          <div class="stat-card__value stat-card__value--${stats.avgScore >= 70 ? 'gold' : 'emerald'}">${stats.avgScore}</div>
          <div class="stat-card__detail">out of 100</div>
        </div>
        <div class="stat-card stagger-in">
          <div class="stat-card__label">Elite Programs</div>
          <div class="stat-card__value stat-card__value--gold">${stats.byTier.elite}</div>
          <div class="stat-card__detail">score 80+</div>
        </div>
        <div class="stat-card stagger-in">
          <div class="stat-card__label">Recurring Revenue</div>
          <div class="stat-card__value stat-card__value--emerald">${recCount}</div>
          <div class="stat-card__detail">${programs.length ? Math.round(recCount / programs.length * 100) : 0}% of portfolio</div>
        </div>
        <div class="stat-card stagger-in">
          <div class="stat-card__label">Avg % Commission</div>
          <div class="stat-card__value">${avgPctComm}%</div>
          <div class="stat-card__detail">${pctPrograms.length} programs${topDollar ? ` · top payout ${topDollarDisplay}` : ''}</div>
        </div>
      </div>

      <!-- Tier Distribution -->
      <div class="section-header">
        <h2 class="section-title">Score Distribution</h2>
      </div>
      <div class="tier-bar">
        ${renderTierBar(stats.byTier, stats.total)}
      </div>
      <div class="tier-legend">
        <span class="tier-legend__item"><span class="tier-legend__dot" style="background:var(--gold)"></span>Elite <span class="tier-legend__count">${stats.byTier.elite}</span></span>
        <span class="tier-legend__item"><span class="tier-legend__dot" style="background:var(--emerald)"></span>Strong <span class="tier-legend__count">${stats.byTier.strong}</span></span>
        <span class="tier-legend__item"><span class="tier-legend__dot" style="background:var(--sky)"></span>Consider <span class="tier-legend__count">${stats.byTier.consider}</span></span>
        <span class="tier-legend__item"><span class="tier-legend__dot" style="background:#6b7280"></span>Low <span class="tier-legend__count">${stats.byTier.low}</span></span>
      </div>

      <!-- Top Programs -->
      <div class="section-header" style="margin-top:36px;">
        <h2 class="section-title">Top Programs</h2>
        <span class="section-action" data-nav="explorer">View all →</span>
      </div>
      <div class="program-cards">
        ${topPrograms.map((p, i) => renderProgramCard(p, i)).join('')}
      </div>

      <!-- Categories -->
      <div class="section-header">
        <h2 class="section-title">Categories</h2>
      </div>
      <div class="category-grid">
        ${Object.entries(stats.byCategory)
          .sort((a, b) => b[1] - a[1])
          .map(([cat, count]) => `
            <div class="category-card" data-filter-category="${cat}">
              <div class="category-card__icon">${CATEGORY_ICONS[cat] || '📂'}</div>
              <div class="category-card__info">
                <div class="category-card__name">${cat}</div>
                <div class="category-card__count">${count} program${count !== 1 ? 's' : ''}</div>
              </div>
            </div>
          `).join('')}
      </div>
    `;
  }

  function renderTierBar(byTier, total) {
    if (!total) return '';
    const pct = t => ((t / total) * 100).toFixed(1);
    return `
      <div class="tier-bar__segment" style="width:${pct(byTier.elite)}%;background:var(--gold)"></div>
      <div class="tier-bar__segment" style="width:${pct(byTier.strong)}%;background:var(--emerald)"></div>
      <div class="tier-bar__segment" style="width:${pct(byTier.consider)}%;background:var(--sky)"></div>
      <div class="tier-bar__segment" style="width:${pct(byTier.low)}%;background:#6b7280"></div>
    `;
  }

  function renderProgramCard(p, idx = 0) {
    const score = p.scoring?.overallScore ?? 0;
    const tierClass = score >= 80 ? 'elite' : score >= 60 ? 'strong' : score >= 40 ? 'consider' : 'low';
    const commDisplay = p.commission?.rate || '—';
    const cookieDisplay = p.cookie ? `${p.cookie.duration} ${p.cookie.unit}` : '—';
    const typeDisplay = p.commission?.type ? p.commission.type.charAt(0).toUpperCase() + p.commission.type.slice(1) : '—';

    return `
      <div class="program-card program-card--${tierClass} stagger-in" data-program-id="${p.id}" style="animation-delay:${idx * 60}ms">
        <div class="program-card__header">
          <div>
            <div class="program-card__name">${escHtml(p.name)}</div>
            <div class="program-card__company">${escHtml(p.company || '')}</div>
          </div>
          <div class="program-card__score program-card__score--${tierClass}">${score}</div>
        </div>
        <div class="program-card__metrics">
          <div class="program-card__metric">
            <span class="program-card__metric-label">Commission</span>
            <span class="program-card__metric-value" style="color:var(--emerald)">${escHtml(commDisplay)}</span>
          </div>
          <div class="program-card__metric">
            <span class="program-card__metric-label">Type</span>
            <span class="program-card__metric-value">${typeDisplay}</span>
          </div>
          <div class="program-card__metric">
            <span class="program-card__metric-label">Cookie</span>
            <span class="program-card__metric-value">${cookieDisplay}</span>
          </div>
          <div class="program-card__metric">
            <span class="program-card__metric-label">Network</span>
            <span class="program-card__metric-value">${escHtml(p.network || '—')}</span>
          </div>
        </div>
        <div class="program-card__tags">
          ${(p.tags || []).slice(0, 3).map(t => {
            const tagClass = t.includes('recurring') ? 'tag--emerald'
              : t.includes('high-ticket') ? 'tag--gold'
              : t.includes('lifetime') ? 'tag--violet'
              : t.includes('saas') || t.includes('b2b') ? 'tag--sky'
              : '';
            return `<span class="tag ${tagClass}">${escHtml(t)}</span>`;
          }).join('')}
          <span class="tag">${escHtml(p.category || '')}</span>
        </div>
      </div>
    `;
  }

  // ─── Explorer View ────────────────────────────────────────
  function renderExplorer(programs, filters, viewMode = 'table') {
    const options = DataLayer.getFilterOptions(programs);

    return `
      <div class="view-header">
        <h1 class="view-header__title">Program Explorer</h1>
        <p class="view-header__subtitle">Browse, filter, and compare all affiliate programs</p>
      </div>

      <!-- Toolbar -->
      <div class="explorer-toolbar">
        <div class="search-box">
          <span class="search-box__icon">🔍</span>
          <input type="text" class="search-box__input" id="explorer-search"
                 placeholder="Search programs, companies, tags..."
                 value="${escAttr(filters.search || '')}">
        </div>

        <select class="filter-select" id="filter-category">
          <option value="all">All Categories</option>
          ${options.categories.map(c => `<option value="${escAttr(c)}" ${filters.category === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>

        <select class="filter-select" id="filter-network">
          <option value="all">All Networks</option>
          ${options.networks.map(n => `<option value="${escAttr(n)}" ${filters.network === n ? 'selected' : ''}>${n}</option>`).join('')}
        </select>

        <select class="filter-select" id="filter-commission-type">
          <option value="all">All Types</option>
          ${options.commTypes.map(t => `<option value="${escAttr(t)}" ${filters.commissionType === t ? 'selected' : ''}>${t.charAt(0).toUpperCase() + t.slice(1)}</option>`).join('')}
        </select>

        <select class="filter-select" id="filter-tier">
          <option value="all">All Tiers</option>
          <option value="elite" ${filters.tier === 'elite' ? 'selected' : ''}>◆ Elite (80+)</option>
          <option value="strong" ${filters.tier === 'strong' ? 'selected' : ''}>▲ Strong (60-79)</option>
          <option value="consider" ${filters.tier === 'consider' ? 'selected' : ''}>● Consider (40-59)</option>
          <option value="low" ${filters.tier === 'low' ? 'selected' : ''}>○ Low (&lt;40)</option>
        </select>

        <div class="view-toggle">
          <button class="view-toggle__btn ${viewMode === 'table' ? 'active' : ''}" data-view="table" title="Table view">☰</button>
          <button class="view-toggle__btn ${viewMode === 'cards' ? 'active' : ''}" data-view="cards" title="Card view">⊞</button>
        </div>

        <button class="btn btn--primary btn--sm" id="btn-add-program">+ Add</button>
      </div>

      <!-- Content -->
      <div id="explorer-content">
        ${viewMode === 'table' ? renderExplorerTable(programs) : renderExplorerCards(programs)}
      </div>
    `;
  }

  function renderExplorerTable(programs) {
    if (!programs.length) {
      return `
        <div class="data-table-wrap">
          <table class="data-table"><tbody>
            <tr><td class="table-empty" colspan="7">No programs match your filters</td></tr>
          </tbody></table>
        </div>
      `;
    }

    return `
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th data-sort="score" class="sorted">Score <span class="sort-arrow">▼</span></th>
              <th data-sort="name">Program <span class="sort-arrow">▼</span></th>
              <th data-sort="category">Category <span class="sort-arrow">▼</span></th>
              <th data-sort="commission">Commission <span class="sort-arrow">▼</span></th>
              <th data-sort="cookie">Cookie <span class="sort-arrow">▼</span></th>
              <th>Network</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${programs.map(p => renderTableRow(p)).join('')}
          </tbody>
        </table>
        <div class="table-pagination">
          <span>Showing ${programs.length} programs</span>
        </div>
      </div>
    `;
  }

  function renderTableRow(p) {
    const score = p.scoring?.overallScore ?? 0;
    const tierColor = score >= 80 ? 'var(--gold)' : score >= 60 ? 'var(--emerald)' : score >= 40 ? 'var(--sky)' : 'var(--text-muted)';
    const commDisplay = p.commission?.rate || '—';
    const commType = p.commission?.type || '';
    const cookieDisplay = p.cookie ? `${p.cookie.duration}d` : '—';
    const statusClass = p.status || 'discovered';

    return `
      <tr data-program-id="${p.id}">
        <td><span class="table-score" style="color:${tierColor}">${score}</span></td>
        <td>
          <div class="table-name">${escHtml(p.name)}</div>
          <div class="table-company">${escHtml(p.company || '')}</div>
        </td>
        <td>${escHtml(p.category || '')}</td>
        <td>
          <span class="table-commission">${escHtml(commDisplay)}</span>
          ${commType ? `<div style="font-size:0.7rem;color:var(--text-muted);margin-top:1px">${commType}</div>` : ''}
        </td>
        <td><span class="table-cookie">${cookieDisplay}</span></td>
        <td><span class="table-network">${escHtml(p.network || '—')}</span></td>
        <td><span class="table-status table-status--${statusClass}">${statusClass}</span></td>
      </tr>
    `;
  }

  function renderExplorerCards(programs) {
    if (!programs.length) {
      return `<div class="empty-state">
        <div class="empty-state__icon">📭</div>
        <div class="empty-state__title">No programs found</div>
        <div class="empty-state__text">Try adjusting your filters</div>
      </div>`;
    }

    return `<div class="cards-grid">${programs.map((p, i) => renderProgramCard(p, i)).join('')}</div>`;
  }

  // ─── Detail Modal ────────────────────────────────────────
  function recurringLabel(commission) {
    const months = commission?.recurringMonths;
    if (months === null) return 'Lifetime';
    if (months) return `${months} months`;
    if (commission?.type === 'revenue share') return 'Per qualifying transaction';
    return 'One-time';
  }

  function renderDetailModal(program) {
    if (!program) return '';
    const p = program;
    const score = p.scoring?.overallScore ?? 0;
    const tierClass = score >= 80 ? 'elite' : score >= 60 ? 'strong' : score >= 40 ? 'consider' : 'low';
    const tierColor = score >= 80 ? 'var(--gold)' : score >= 60 ? 'var(--emerald)' : score >= 40 ? 'var(--sky)' : 'var(--text-muted)';

    return `
      <div class="modal__header">
        <div class="modal__title-group">
          <h2 class="modal__title">${escHtml(p.name)}</h2>
          <div class="modal__company">${escHtml(p.company || '')} · ${escHtml(p.category || '')} · ${escHtml(p.network || 'Direct')}</div>
        </div>
        <button class="modal__close" id="modal-close">✕</button>
      </div>

      <div class="modal__body">
        <!-- Score -->
        <div class="modal__section" style="text-align:center">
          <div class="modal__score-ring" style="border-color:${tierColor};color:${tierColor};background:${tierColor}18">
            ${score}
          </div>
          <div style="font-size:0.82rem;color:var(--text-secondary)">
            ${p.scoring?.tier?.label || 'Unscored'} Tier
          </div>
        </div>

        <!-- Commission Details -->
        <div class="modal__section">
          <div class="modal__section-title">Commission Details</div>
          <div class="modal__detail-grid">
            <div class="modal__detail">
              <div class="modal__detail-label">Rate</div>
              <div class="modal__detail-value" style="color:var(--emerald)">${escHtml(p.commission?.rate || '—')}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Type</div>
              <div class="modal__detail-value">${escHtml((p.commission?.type || '—').charAt(0).toUpperCase() + (p.commission?.type || '—').slice(1))}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Cookie Duration</div>
              <div class="modal__detail-value">${p.cookie ? `${p.cookie.duration} ${p.cookie.unit}` : '—'}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Recurring</div>
              <div class="modal__detail-value">${escHtml(recurringLabel(p.commission))}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Min. Payout</div>
              <div class="modal__detail-value">${escHtml(p.commission?.minimumPayout || '—')}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Payment</div>
              <div class="modal__detail-value">${escHtml(p.commission?.paymentFrequency || 'monthly')}</div>
            </div>
          </div>
        </div>

        <!-- Performance Metrics -->
        <div class="modal__section">
          <div class="modal__section-title">Performance Metrics</div>
          <div class="modal__detail-grid">
            <div class="modal__detail">
              <div class="modal__detail-label">EPC</div>
              <div class="modal__detail-value">${p.metrics?.epc ? `$${p.metrics.epc.toFixed(2)}` : '—'}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Conversion Rate</div>
              <div class="modal__detail-value">${p.metrics?.conversionRate ? `${p.metrics.conversionRate}%` : '—'}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Avg Order Value</div>
              <div class="modal__detail-value">${p.metrics?.averageOrderValue ? `$${p.metrics.averageOrderValue.toLocaleString()}` : '—'}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Customer LTV</div>
              <div class="modal__detail-value">${p.metrics?.customerLTV ? `$${p.metrics.customerLTV.toLocaleString()}` : '—'}</div>
            </div>
          </div>
        </div>

        <!-- Quality Signals -->
        <div class="modal__section">
          <div class="modal__section-title">Quality Signals</div>
          <div class="modal__detail-grid">
            <div class="modal__detail">
              <div class="modal__detail-label">Brand Reputation</div>
              <div class="modal__detail-value">${renderBar(p.qualitySignals?.brandReputation, 10)}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Product Quality</div>
              <div class="modal__detail-value">${renderBar(p.qualitySignals?.productQuality, 10)}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Affiliate Support</div>
              <div class="modal__detail-value">${renderBar(p.qualitySignals?.affiliateSupport, 10)}</div>
            </div>
            <div class="modal__detail">
              <div class="modal__detail-label">Public Reviews</div>
              <div class="modal__detail-value">${p.qualitySignals?.publicReviews ? `${'★'.repeat(Math.round(p.qualitySignals.publicReviews))}${'☆'.repeat(5 - Math.round(p.qualitySignals.publicReviews))}` : '—'}</div>
            </div>
          </div>
          <div style="display:flex;gap:16px;margin-top:12px">
            ${p.qualitySignals?.creativeAssets ? '<span class="tag tag--emerald">✓ Creative Assets</span>' : ''}
            ${p.qualitySignals?.dedicatedManager ? '<span class="tag tag--sky">✓ Dedicated Manager</span>' : ''}
          </div>
        </div>

        <!-- Score Breakdown -->
        <div class="modal__section">
          <div class="modal__section-title">Score Breakdown</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${renderScoreRow('Commission Value', p.scoring?.commissionValue, 25, 'var(--gold)')}
            ${renderScoreRow('Recurring Revenue', p.scoring?.recurringRevenue, 20, 'var(--emerald)')}
            ${renderScoreRow('Conversion / EPC', p.scoring?.conversionEpc, 15, 'var(--sky)')}
            ${renderScoreRow('Cookie Duration', p.scoring?.cookieDuration, 10, 'var(--violet)')}
            ${renderScoreRow('Brand Reputation', p.scoring?.brandReputation, 10, 'var(--amber)')}
            ${renderScoreRow('Customer LTV', p.scoring?.customerLtv, 10, 'var(--teal, #2dd4bf)')}
            ${renderScoreRow('Affiliate Support', p.scoring?.affiliateSupport, 5, 'var(--pink, #ec4899)')}
            ${renderScoreRow('Ease of Entry', p.scoring?.easeOfEntry, 5, '#6b7280')}
          </div>
        </div>

        <!-- Notes -->
        <div class="modal__section">
          <div class="modal__section-title">Notes & Status</div>
          <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:12px">
            <select class="modal__status-select" id="modal-status" data-program-id="${p.id}">
              ${['discovered','evaluating','approved','joined','rejected','paused'].map(s =>
                `<option value="${s}" ${p.status === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`
              ).join('')}
            </select>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${(p.tags || []).map(t => `<span class="tag">${escHtml(t)}</span>`).join('')}
            </div>
          </div>
          <textarea class="modal__notes" id="modal-notes" data-program-id="${p.id}" placeholder="Add your notes...">${escHtml(p.notes || '')}</textarea>
        </div>
      </div>

      <!-- Actions -->
      <div class="modal__actions">
        ${p.url ? `<a href="${escAttr(p.url)}" target="_blank" class="btn btn--primary">Apply Now →</a>` : ''}
        ${p.website ? `<a href="${escAttr(p.website)}" target="_blank" class="btn btn--ghost">Visit Website</a>` : ''}
        <button class="btn btn--ghost" id="modal-delete" data-program-id="${p.id}" style="color:var(--rose)">🗑 Delete</button>
        <button class="btn btn--ghost" id="modal-save" data-program-id="${p.id}" style="margin-left:auto">Save Changes</button>
      </div>
    `;
  }

  function renderBar(value, max) {
    if (value == null) return '—';
    const pct = (value / max) * 100;
    const color = pct >= 70 ? 'var(--emerald)' : pct >= 40 ? 'var(--gold)' : 'var(--rose)';
    return `
      <div style="display:flex;align-items:center;gap:10px">
        <div style="flex:1;height:6px;background:var(--bg-overlay);border-radius:99px;overflow:hidden">
          <div style="width:${pct}%;height:100%;background:${color};border-radius:99px;transition:width 0.4s"></div>
        </div>
        <span style="font-family:var(--font-mono);font-size:0.82rem;min-width:28px">${value}/${max}</span>
      </div>
    `;
  }

  function renderScoreRow(label, value, max, color) {
    const v = value ?? 0;
    const pct = (v / max) * 100;
    return `
      <div style="display:flex;align-items:center;gap:12px">
        <span style="font-size:0.78rem;color:var(--text-secondary);width:140px;flex-shrink:0">${label}</span>
        <div style="flex:1;height:8px;background:var(--bg-overlay);border-radius:99px;overflow:hidden">
          <div style="width:${pct}%;height:100%;background:${color};border-radius:99px;transition:width 0.5s"></div>
        </div>
        <span style="font-family:var(--font-mono);font-size:0.78rem;font-weight:600;color:var(--text-primary);min-width:40px;text-align:right">${v}/${max}</span>
      </div>
    `;
  }

  // ─── Discovery View ────────────────────────────────────────
  function renderDiscovery(scanHistory = []) {
    return `
      <div class="view-header">
        <h1 class="view-header__title">Discovery Engine</h1>
        <p class="view-header__subtitle">Scan company websites to find affiliate programs</p>
      </div>

      <div class="discovery-input-group">
        <input type="text" class="discovery-input" id="scan-url-input"
               placeholder="Enter company URL (e.g., https://hubspot.com)">
        <button class="btn btn--primary" id="btn-scan">🔍 Scan</button>
      </div>

      <div id="scan-status-area"></div>
      <div id="scan-results" class="scan-results">
        ${scanHistory.map(r => renderScanResult(r)).join('')}
      </div>

      ${scanHistory.length ? `
        <div class="scan-history">
          <div class="section-header">
            <h2 class="section-title">Scan History</h2>
            <span class="section-action" id="clear-scan-history">Clear</span>
          </div>
        </div>
      ` : `
        <div class="empty-state" style="margin-top:40px">
          <div class="empty-state__icon">🔭</div>
          <div class="empty-state__title">Ready to discover</div>
          <div class="empty-state__text">Enter a company URL above to scan for affiliate programs.<br>The scanner checks common paths like /affiliates, /partners, /referral-program</div>
        </div>
      `}
    `;
  }

  function renderScanResult(result) {
    if (!result) return '';
    const found = result.found;
    const confidence = result.confidence || 'low';
    const details = result.details || {};

    return `
      <div class="scan-result-card">
        <div class="scan-result-card__header">
          <span class="scan-result-card__url">${escHtml(result.url || '')}</span>
          <span class="scan-result-card__confidence confidence--${confidence}">${confidence} confidence</span>
        </div>
        ${found ? `
          <div class="modal__detail-grid" style="margin-top:12px">
            ${details.commissionRates?.length ? `<div class="modal__detail"><div class="modal__detail-label">Commission</div><div class="modal__detail-value" style="color:var(--emerald)">${escHtml(details.commissionRates.join(', '))}</div></div>` : ''}
            ${details.cookieDuration?.length ? `<div class="modal__detail"><div class="modal__detail-label">Cookie</div><div class="modal__detail-value">${escHtml(details.cookieDuration.join(', '))}</div></div>` : ''}
            ${details.networks?.length ? `<div class="modal__detail"><div class="modal__detail-label">Network</div><div class="modal__detail-value">${escHtml(details.networks.join(', '))}</div></div>` : ''}
            ${details.paymentTerms?.length ? `<div class="modal__detail"><div class="modal__detail-label">Payment</div><div class="modal__detail-value">${escHtml(details.paymentTerms.join(', '))}</div></div>` : ''}
          </div>
          <div style="margin-top:16px;display:flex;gap:10px">
            <button class="btn btn--primary btn--sm" data-add-scanned='${JSON.stringify({found: result.found, url: result.url, details: result.details, confidence: result.confidence}).replace(/'/g, "&#39;")}'>+ Add to Database</button>
            ${details.signupUrls?.length ? `<a href="${escAttr(details.signupUrls[0])}" target="_blank" class="btn btn--ghost btn--sm">Visit Page →</a>` : ''}
          </div>
        ` : `
          <div style="color:var(--text-muted);font-size:0.88rem;margin-top:8px">No affiliate program page found at this URL.</div>
        `}
      </div>
    `;
  }

  // ─── Analytics View ────────────────────────────────────────
  function renderAnalytics() {
    return `
      <div class="view-header">
        <h1 class="view-header__title">Analytics</h1>
        <p class="view-header__subtitle">Visual insights across your affiliate program portfolio</p>
      </div>

      <div class="charts-grid">
        <div class="chart-card">
          <div class="chart-card__title">Score Distribution</div>
          <div style="height:260px"><canvas id="chart-score-dist"></canvas></div>
        </div>
        <div class="chart-card">
          <div class="chart-card__title">Commission Types</div>
          <div style="height:260px"><canvas id="chart-commission-types"></canvas></div>
        </div>
        <div class="chart-card">
          <div class="chart-card__title">Programs by Category</div>
          <div style="height:300px"><canvas id="chart-categories"></canvas></div>
        </div>
        <div class="chart-card">
          <div class="chart-card__title">Network Distribution</div>
          <div style="height:300px"><canvas id="chart-networks"></canvas></div>
        </div>
        <div class="chart-card" style="grid-column:1/-1">
          <div class="chart-card__title">Top 10 Programs by Score</div>
          <div style="height:340px"><canvas id="chart-top-earners"></canvas></div>
        </div>
        <div class="chart-card">
          <div class="chart-card__title">Cookie Duration Distribution</div>
          <div style="height:260px"><canvas id="chart-cookie-dist"></canvas></div>
        </div>
      </div>
    `;
  }

  // ─── Add Program Form (in modal) ────────────────────────────
  function renderAddProgramForm() {
    return `
      <div class="modal__header">
        <div class="modal__title-group">
          <h2 class="modal__title">Add Program</h2>
          <div class="modal__company">Manually add a new affiliate program</div>
        </div>
        <button class="modal__close" id="modal-close">✕</button>
      </div>

      <div class="modal__body">
        <div class="form-grid">
          <div class="form-group">
            <label class="form-label">Program Name *</label>
            <input class="form-input" id="add-name" placeholder="e.g. HubSpot Affiliate Program">
          </div>
          <div class="form-group">
            <label class="form-label">Company</label>
            <input class="form-input" id="add-company" placeholder="e.g. HubSpot">
          </div>
          <div class="form-group">
            <label class="form-label">Affiliate URL</label>
            <input class="form-input" id="add-url" placeholder="https://...">
          </div>
          <div class="form-group">
            <label class="form-label">Website</label>
            <input class="form-input" id="add-website" placeholder="https://...">
          </div>
          <div class="form-group">
            <label class="form-label">Category</label>
            <select class="form-input" id="add-category">
              <option value="">Select...</option>
              <option value="SaaS">SaaS</option>
              <option value="Hosting">Hosting</option>
              <option value="Finance">Finance</option>
              <option value="Education">Education</option>
              <option value="E-commerce">E-commerce</option>
              <option value="Marketing">Marketing</option>
              <option value="Travel & Luxury">Travel & Luxury</option>
              <option value="Health & Wellness">Health & Wellness</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Network</label>
            <select class="form-input" id="add-network">
              <option value="Direct">Direct</option>
              <option value="ShareASale">ShareASale</option>
              <option value="CJ Affiliate">CJ Affiliate</option>
              <option value="Impact">Impact</option>
              <option value="PartnerStack">PartnerStack</option>
              <option value="Awin">Awin</option>
              <option value="Rakuten">Rakuten</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Commission Rate</label>
            <input class="form-input" id="add-rate" placeholder="e.g. 30% or $200">
          </div>
          <div class="form-group">
            <label class="form-label">Commission Type</label>
            <select class="form-input" id="add-comm-type">
              <option value="recurring">Recurring</option>
              <option value="one-time">One-Time</option>
              <option value="tiered">Tiered</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Cookie Duration (days)</label>
            <input class="form-input" id="add-cookie" type="number" placeholder="e.g. 30">
          </div>
          <div class="form-group">
            <label class="form-label">Tags (comma separated)</label>
            <input class="form-input" id="add-tags" placeholder="e.g. saas, recurring, b2b">
          </div>
          <div class="form-group form-group--full">
            <label class="form-label">Notes</label>
            <textarea class="modal__notes" id="add-notes" placeholder="Any notes about this program..."></textarea>
          </div>
        </div>
      </div>

      <div class="modal__actions">
        <button class="btn btn--primary" id="btn-save-new-program">Save Program</button>
        <button class="btn btn--ghost" id="modal-close-2">Cancel</button>
      </div>
    `;
  }

  // ─── Toast ────────────────────────────────────────
  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = { success: '✓', error: '✕', info: 'ℹ' };
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `<span>${icons[type] || ''}</span> ${escHtml(message)}`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  // ─── Helpers ────────────────────────────────────────
  function escHtml(str) {
    if (!str) return '';
    const d = document.createElement('div');
    d.textContent = String(str);
    return d.innerHTML;
  }

  function escAttr(str) {
    return String(str || '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  return {
    renderDashboard,
    renderExplorer,
    renderExplorerTable,
    renderExplorerCards,
    renderDetailModal,
    renderDiscovery,
    renderScanResult,
    renderAnalytics,
    renderAddProgramForm,
    renderProgramCard,
    showToast,
    CATEGORY_ICONS
  };
})();
