/**
 * Data Layer — Fetches, caches, filters, sorts, and searches programs
 */

const DataLayer = (() => {
  const API_BASE = '/api';
  let _programs = [];
  let _stats = null;

  /**
   * Fetch all programs from the API and score them
   */
  async function loadPrograms() {
    try {
      const res = await fetch(`${API_BASE}/programs?limit=500`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      _programs = Array.isArray(data.programs) ? data.programs : (Array.isArray(data) ? data : []);
      // Client-side scoring as fallback
      _programs = ScoringEngine.scoreAll(_programs);
      return _programs;
    } catch (err) {
      console.error('Failed to load programs:', err);
      return [];
    }
  }

  /**
   * Get cached programs (call loadPrograms first)
   */
  function getPrograms() {
    return _programs;
  }

  /**
   * Fetch dashboard stats
   */
  async function loadStats() {
    try {
      const res = await fetch(`${API_BASE}/stats`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      _stats = await res.json();
      return _stats;
    } catch (err) {
      console.error('Failed to load stats:', err);
      return null;
    }
  }

  /**
   * Filter programs client-side
   */
  function filterPrograms(programs, filters) {
    let result = [...programs];

    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(p =>
        p.name?.toLowerCase().includes(q) ||
        p.company?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.subcategory?.toLowerCase().includes(q) ||
        p.network?.toLowerCase().includes(q) ||
        p.tags?.some(t => t.toLowerCase().includes(q)) ||
        p.notes?.toLowerCase().includes(q)
      );
    }

    if (filters.category && filters.category !== 'all') {
      result = result.filter(p => p.category === filters.category);
    }

    if (filters.network && filters.network !== 'all') {
      result = result.filter(p => p.network === filters.network);
    }

    if (filters.commissionType && filters.commissionType !== 'all') {
      result = result.filter(p => p.commission?.type === filters.commissionType);
    }

    if (filters.status && filters.status !== 'all') {
      result = result.filter(p => p.status === filters.status);
    }

    if (filters.tier && filters.tier !== 'all') {
      const tierRanges = {
        elite: [80, 100],
        strong: [60, 79],
        consider: [40, 59],
        low: [0, 39]
      };
      const range = tierRanges[filters.tier];
      if (range) {
        result = result.filter(p => {
          const score = p.scoring?.overallScore ?? 0;
          return score >= range[0] && score <= range[1];
        });
      }
    }

    return result;
  }

  /**
   * Sort programs by a field
   */
  function sortPrograms(programs, sortBy, sortDir = 'desc') {
    const sorted = [...programs];
    const dir = sortDir === 'asc' ? 1 : -1;

    sorted.sort((a, b) => {
      let va, vb;

      switch (sortBy) {
        case 'score':
          va = a.scoring?.overallScore ?? 0;
          vb = b.scoring?.overallScore ?? 0;
          break;
        case 'name':
          va = a.name?.toLowerCase() ?? '';
          vb = b.name?.toLowerCase() ?? '';
          return dir * va.localeCompare(vb);
        case 'commission':
          va = a.commission?.rateValue ?? 0;
          vb = b.commission?.rateValue ?? 0;
          break;
        case 'cookie':
          va = a.cookie?.duration ?? 0;
          vb = b.cookie?.duration ?? 0;
          break;
        case 'epc':
          va = a.metrics?.epc ?? 0;
          vb = b.metrics?.epc ?? 0;
          break;
        case 'category':
          va = a.category ?? '';
          vb = b.category ?? '';
          return dir * va.localeCompare(vb);
        case 'dateAdded':
          va = new Date(a.dateAdded || 0).getTime();
          vb = new Date(b.dateAdded || 0).getTime();
          break;
        default:
          va = a.scoring?.overallScore ?? 0;
          vb = b.scoring?.overallScore ?? 0;
      }

      return dir * (va - vb);
    });

    return sorted;
  }

  /**
   * Get unique values for filter dropdowns
   */
  function getFilterOptions(programs) {
    const categories = [...new Set(programs.map(p => p.category).filter(Boolean))].sort();
    const networks = [...new Set(programs.map(p => p.network).filter(Boolean))].sort();
    const statuses = [...new Set(programs.map(p => p.status).filter(Boolean))].sort();
    const commTypes = [...new Set(programs.map(p => p.commission?.type).filter(Boolean))].sort();
    return { categories, networks, statuses, commTypes };
  }

  /**
   * Add a new program
   */
  async function addProgram(program) {
    const res = await fetch(`${API_BASE}/programs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(program)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = await res.json();
    await loadPrograms();
    return saved;
  }

  /**
   * Update a program
   */
  async function updateProgram(id, updates) {
    const res = await fetch(`${API_BASE}/programs/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const saved = await res.json();
    await loadPrograms();
    return saved;
  }

  /**
   * Delete a program
   */
  async function deleteProgram(id) {
    const res = await fetch(`${API_BASE}/programs/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await loadPrograms();
  }

  /**
   * Scan a URL for affiliate program info
   */
  async function scanUrl(url) {
    const res = await fetch(`${API_BASE}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  /**
   * Get computed stats from the cached programs
   */
  function computeStats(programs) {
    if (!programs.length) return {
      total: 0, avgScore: 0, topScore: 0, topProgram: null,
      byCategory: {}, byNetwork: {}, byTier: {}, byCommType: {}
    };

    const scores = programs.map(p => p.scoring?.overallScore ?? 0);
    const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    const topIdx = scores.indexOf(Math.max(...scores));

    const byCategory = {};
    const byNetwork = {};
    const byTier = { elite: 0, strong: 0, consider: 0, low: 0 };
    const byCommType = {};

    programs.forEach(p => {
      // By category
      const cat = p.category || 'Other';
      byCategory[cat] = (byCategory[cat] || 0) + 1;

      // By network
      const net = p.network || 'Unknown';
      byNetwork[net] = (byNetwork[net] || 0) + 1;

      // By tier
      const score = p.scoring?.overallScore ?? 0;
      if (score >= 80) byTier.elite++;
      else if (score >= 60) byTier.strong++;
      else if (score >= 40) byTier.consider++;
      else byTier.low++;

      // By commission type
      const ct = p.commission?.type || 'unknown';
      byCommType[ct] = (byCommType[ct] || 0) + 1;
    });

    return {
      total: programs.length,
      avgScore,
      topScore: scores[topIdx],
      topProgram: programs[topIdx],
      byCategory,
      byNetwork,
      byTier,
      byCommType
    };
  }

  return {
    loadPrograms,
    getPrograms,
    loadStats,
    filterPrograms,
    sortPrograms,
    getFilterOptions,
    addProgram,
    updateProgram,
    deleteProgram,
    scanUrl,
    computeStats
  };
})();
