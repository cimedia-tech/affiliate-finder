/**
 * Affiliate Program Scoring Engine
 * Weighted algorithm that ranks programs on a 0-100 scale
 */

const ScoringEngine = (() => {

  const WEIGHTS = {
    commissionValue: 25,
    recurringRevenue: 20,
    conversionEpc: 15,
    cookieDuration: 10,
    brandReputation: 10,
    customerLtv: 10,
    affiliateSupport: 5,
    easeOfEntry: 5
  };

  const TIERS = [
    { label: 'Elite',             min: 80, color: '#f0b429', icon: '◆' },
    { label: 'Strong Pick',       min: 60, color: '#10b981', icon: '▲' },
    { label: 'Worth Considering', min: 40, color: '#60a5fa', icon: '●' },
    { label: 'Low Priority',      min: 0,  color: '#6b7280', icon: '○' }
  ];

  /**
   * Score the commission value (0-25)
   */
  function scoreCommission(commission) {
    if (!commission) return 8;
    const { type, rateValue, amount } = commission;

    let base = 0;

    // Score based on rate percentage
    if (rateValue) {
      if (rateValue >= 50) base = 22;
      else if (rateValue >= 30) base = 18;
      else if (rateValue >= 20) base = 14;
      else if (rateValue >= 10) base = 10;
      else base = 6;
    }

    // Score based on flat dollar amount
    if (amount) {
      if (amount >= 500) base = Math.max(base, 23);
      else if (amount >= 200) base = Math.max(base, 19);
      else if (amount >= 100) base = Math.max(base, 15);
      else if (amount >= 50) base = Math.max(base, 11);
      else base = Math.max(base, 7);
    }

    // Boost for hybrid (both rate + amount)
    if (type === 'hybrid') base = Math.min(25, base + 2);

    return Math.min(25, base);
  }

  /**
   * Score recurring revenue potential (0-20)
   */
  function scoreRecurring(commission) {
    if (!commission) return 5;
    const { type, recurringMonths } = commission;

    if (type === 'one-time') return 5;

    // Lifetime recurring = gold standard
    if (recurringMonths === null || recurringMonths === 0 || recurringMonths === undefined) {
      if (type === 'recurring' || type === 'hybrid') return 20;
    }

    if (type === 'recurring' || type === 'hybrid') {
      if (recurringMonths >= 24) return 18;
      if (recurringMonths >= 12) return 15;
      if (recurringMonths >= 6) return 12;
      return 10;
    }

    if (type === 'tiered') return 12;

    return 5;
  }

  /**
   * Score cookie duration (0-10)
   */
  function scoreCookie(cookie) {
    if (!cookie || !cookie.duration) return 4;
    const days = cookie.unit === 'days' ? cookie.duration : cookie.duration * 30;

    if (days >= 365) return 10;
    if (days >= 90) return 9;
    if (days >= 60) return 7;
    if (days >= 30) return 5;
    if (days >= 14) return 3;
    return 2;
  }

  /**
   * Score based on EPC and conversion rate (0-15)
   */
  function scoreConversion(metrics) {
    if (!metrics) return 7;
    let score = 7;

    if (metrics.epc) {
      if (metrics.epc >= 100) score = 14;
      else if (metrics.epc >= 50) score = 12;
      else if (metrics.epc >= 25) score = 10;
      else if (metrics.epc >= 10) score = 8;
      else score = 6;
    }

    if (metrics.conversionRate) {
      if (metrics.conversionRate >= 5) score = Math.min(15, score + 2);
      else if (metrics.conversionRate >= 3) score = Math.min(15, score + 1);
    }

    return Math.min(15, score);
  }

  /**
   * Score brand reputation (0-10)
   */
  function scoreBrand(qualitySignals) {
    if (!qualitySignals) return 5;
    return Math.min(10, qualitySignals.brandReputation || 5);
  }

  /**
   * Score customer LTV (0-10)
   */
  function scoreLtv(metrics) {
    if (!metrics || !metrics.customerLTV) return 5;
    const ltv = metrics.customerLTV;

    if (ltv >= 10000) return 10;
    if (ltv >= 5000) return 9;
    if (ltv >= 2000) return 8;
    if (ltv >= 1000) return 6;
    if (ltv >= 500) return 5;
    return 3;
  }

  /**
   * Score affiliate support quality (0-5)
   */
  function scoreSupport(qualitySignals) {
    if (!qualitySignals) return 2;
    let score = Math.round((qualitySignals.affiliateSupport || 5) / 2);
    if (qualitySignals.creativeAssets) score = Math.min(5, score + 1);
    if (qualitySignals.dedicatedManager) score = Math.min(5, score + 1);
    return Math.min(5, score);
  }

  /**
   * Score ease of entry (0-5)
   */
  function scoreEase(program) {
    let score = 3;
    if (program.network === 'Direct') score += 1;
    if (program.network === 'ShareASale' || program.network === 'Awin') score += 1;
    return Math.min(5, score);
  }

  /**
   * Calculate all scores for a program
   * @param {Object} program - The program object
   * @returns {Object} Scoring breakdown + overallScore (0-100)
   */
  function calculate(program) {
    const breakdown = {
      commissionValue: scoreCommission(program.commission),
      recurringRevenue: scoreRecurring(program.commission),
      cookieDuration: scoreCookie(program.cookie),
      conversionEpc: scoreConversion(program.metrics),
      brandReputation: scoreBrand(program.qualitySignals),
      customerLtv: scoreLtv(program.metrics),
      affiliateSupport: scoreSupport(program.qualitySignals),
      easeOfEntry: scoreEase(program)
    };

    const overallScore = Object.values(breakdown).reduce((sum, v) => sum + v, 0);

    return {
      ...breakdown,
      overallScore: Math.min(100, Math.round(overallScore)),
      tier: getTier(overallScore)
    };
  }

  /**
   * Get the tier label for a given score
   */
  function getTier(score) {
    for (const tier of TIERS) {
      if (score >= tier.min) return tier;
    }
    return TIERS[TIERS.length - 1];
  }

  /**
   * Score all programs in an array
   */
  function scoreAll(programs) {
    return programs.map(p => {
      const scoring = calculate(p);
      return { ...p, scoring };
    });
  }

  return { calculate, scoreAll, getTier, TIERS, WEIGHTS };
})();

// Export for Node.js or browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ScoringEngine;
}
