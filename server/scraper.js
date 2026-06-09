/**
 * @module scraper
 * @description Scans websites for affiliate program information by probing
 * common affiliate paths and extracting structured data from page content.
 */

const cheerio = require('cheerio');

/** Common paths where companies host affiliate program pages */
const AFFILIATE_PATHS = [
  '/affiliates',
  '/affiliate-program',
  '/affiliate',
  '/partners',
  '/partner-program',
  '/become-a-partner',
  '/referral',
  '/referral-program',
  '/refer',
  '/reseller',
  '/ambassador',
];

/** Known affiliate network names to detect in page content */
const KNOWN_NETWORKS = [
  'ShareASale',
  'CJ Affiliate',
  'Commission Junction',
  'Impact',
  'Impact Radius',
  'Rakuten',
  'Awin',
  'FlexOffers',
  'PartnerStack',
  'Refersion',
  'Post Affiliate Pro',
  'Tapfiliate',
  'FirstPromoter',
  'ClickBank',
  'JVZoo',
  'WarriorPlus',
  'Digistore24',
  'MaxBounty',
  'PeerFly',
  'AvantLink',
  'Pepperjam',
  'Partnerize',
  'TradeDoubler',
  'Webgains',
  'Admitad',
];

/** Default User-Agent to avoid bot detection */
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/** Request timeout in milliseconds */
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Fetches a URL with timeout and error handling.
 * @param {string} url - The URL to fetch
 * @returns {Promise<{ok: boolean, status: number, html: string}>}
 */
async function safeFetch(url) {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      return { ok: false, status: response.status, html: '' };
    }

    const html = await response.text();
    return { ok: true, status: response.status, html };
  } catch (err) {
    // AbortError = timeout, TypeError = network failure, etc.
    return { ok: false, status: 0, html: '', error: err.message };
  }
}

/**
 * Extracts commission rate patterns from text content.
 * Looks for percentages (e.g. "30%", "up to 50%") and flat amounts ("$200", "$50 per sale").
 * @param {string} text - Page text to search
 * @returns {string[]} Array of matched commission strings
 */
function extractCommissionRates(text) {
  const patterns = [
    /(?:up\s+to\s+)?\d{1,3}(?:\.\d{1,2})?\s*%/gi,
    /\$\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?(?:\s*(?:per|\/)\s*(?:sale|referral|signup|lead|conversion))?/gi,
    /(?:earn|commission|payout|receive|get)\s+(?:up\s+to\s+)?\$?\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?%?/gi,
  ];

  const matches = new Set();
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (found) {
      found.forEach((m) => matches.add(m.trim()));
    }
  }
  return [...matches];
}

/**
 * Extracts cookie duration from text content.
 * Looks for patterns like "30 days", "90 day cookie", "cookie duration: 60 days".
 * @param {string} text - Page text to search
 * @returns {string[]} Array of matched cookie duration strings
 */
function extractCookieDuration(text) {
  const patterns = [
    /\d{1,4}\s*[-‑]?\s*days?\s*cookie/gi,
    /cookie\s*(?:duration|length|life|period|window)\s*(?:[:=]|of|is)?\s*\d{1,4}\s*days?/gi,
    /\d{1,4}\s*[-‑]?\s*days?\s*(?:tracking|referral|attribution)/gi,
    /(?:tracking|referral|attribution)\s*(?:period|window|duration)\s*(?:[:=]|of|is)?\s*\d{1,4}\s*days?/gi,
  ];

  const matches = new Set();
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (found) {
      found.forEach((m) => matches.add(m.trim()));
    }
  }
  return [...matches];
}

/**
 * Extracts payment terms from text content.
 * Looks for patterns like "net 30", "monthly payments", "minimum payout $50".
 * @param {string} text - Page text to search
 * @returns {string[]} Array of matched payment term strings
 */
function extractPaymentTerms(text) {
  const patterns = [
    /net\s*\d{1,3}/gi,
    /(?:paid|payment|payout)\s*(?:on\s+a\s+)?(?:monthly|weekly|bi-weekly|quarterly)\s*(?:basis)?/gi,
    /minimum\s*(?:payout|payment|threshold)\s*(?:[:=]|of|is)?\s*\$?\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?/gi,
    /(?:pay(?:ment)?s?\s+(?:via|through|by)\s+)(?:PayPal|Stripe|wire\s*transfer|ACH|check|direct\s*deposit)/gi,
    /\$\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?\s*minimum/gi,
  ];

  const matches = new Set();
  for (const pattern of patterns) {
    const found = text.match(pattern);
    if (found) {
      found.forEach((m) => matches.add(m.trim()));
    }
  }
  return [...matches];
}

/**
 * Detects known affiliate network mentions in text content.
 * @param {string} text - Page text to search
 * @returns {string[]} Array of detected network names
 */
function detectNetworks(text) {
  const lowerText = text.toLowerCase();
  return KNOWN_NETWORKS.filter((network) =>
    lowerText.includes(network.toLowerCase())
  );
}

/**
 * Extracts potential application/signup URLs from the page.
 * @param {cheerio.CheerioAPI} $ - Cheerio instance loaded with HTML
 * @param {string} baseUrl - The base URL for resolving relative links
 * @returns {string[]} Array of signup/application URLs
 */
function extractSignupUrls($, baseUrl) {
  const signupKeywords =
    /apply|sign\s*up|join|register|get\s*started|become|enroll|start\s*earning/i;
  const urls = new Set();

  $('a').each((_, el) => {
    const href = $(el).attr('href');
    const text = $(el).text().trim();

    if (href && (signupKeywords.test(text) || signupKeywords.test(href))) {
      try {
        const resolved = new URL(href, baseUrl).href;
        urls.add(resolved);
      } catch {
        // Skip invalid URLs
      }
    }
  });

  return [...urls];
}

/**
 * Determines confidence level based on how much data was extracted.
 * @param {object} details - Extracted affiliate program details
 * @returns {'high'|'medium'|'low'} Confidence level
 */
function calculateConfidence(details) {
  let signals = 0;
  if (details.commissionRates.length > 0) signals++;
  if (details.cookieDuration.length > 0) signals++;
  if (details.paymentTerms.length > 0) signals++;
  if (details.networks.length > 0) signals++;
  if (details.signupUrls.length > 0) signals++;

  if (signals >= 3) return 'high';
  if (signals >= 1) return 'medium';
  return 'low';
}

/**
 * Scans a website for affiliate program information.
 *
 * Probes common affiliate-related URL paths on the given domain, parses
 * each successful response with Cheerio, and extracts structured affiliate
 * program details including commission rates, cookie duration, payment
 * terms, network affiliations, and signup URLs.
 *
 * @param {string} baseUrl - The company's base URL (e.g. "https://example.com")
 * @returns {Promise<{found: boolean, url: string, details: object, confidence: string, rawText: string}>}
 *
 * @example
 * const result = await scanUrl('https://example.com');
 * if (result.found) {
 *   console.log('Commission rates:', result.details.commissionRates);
 * }
 */
async function scanUrl(baseUrl) {
  // Normalize the base URL
  let normalizedBase = baseUrl.trim();
  if (!/^https?:\/\//i.test(normalizedBase)) {
    normalizedBase = `https://${normalizedBase}`;
  }
  // Remove trailing slash
  normalizedBase = normalizedBase.replace(/\/+$/, '');

  const aggregatedDetails = {
    commissionRates: [],
    cookieDuration: [],
    paymentTerms: [],
    networks: [],
    signupUrls: [],
  };

  let bestPageUrl = '';
  let allRawText = '';
  let pagesFound = 0;

  // Probe each known affiliate path
  const probePromises = AFFILIATE_PATHS.map(async (path) => {
    const probeUrl = `${normalizedBase}${path}`;
    const result = await safeFetch(probeUrl);
    return { path, probeUrl, ...result };
  });

  const probeResults = await Promise.allSettled(probePromises);

  for (const settled of probeResults) {
    if (settled.status !== 'fulfilled') continue;
    const { probeUrl, ok, html } = settled.value;

    if (!ok || !html) continue;

    pagesFound++;
    const $ = cheerio.load(html);

    // Extract visible text content (strip scripts, styles, nav, footer)
    $('script, style, noscript, nav, footer, header').remove();
    const pageText = $('body').text().replace(/\s+/g, ' ').trim();

    allRawText += `\n--- ${probeUrl} ---\n${pageText}\n`;

    // Extract data
    const commissions = extractCommissionRates(pageText);
    const cookies = extractCookieDuration(pageText);
    const payments = extractPaymentTerms(pageText);
    const networks = detectNetworks(pageText);
    const signupUrls = extractSignupUrls($, probeUrl);

    // Merge into aggregated details (deduplicated)
    commissions.forEach((c) => {
      if (!aggregatedDetails.commissionRates.includes(c))
        aggregatedDetails.commissionRates.push(c);
    });
    cookies.forEach((c) => {
      if (!aggregatedDetails.cookieDuration.includes(c))
        aggregatedDetails.cookieDuration.push(c);
    });
    payments.forEach((p) => {
      if (!aggregatedDetails.paymentTerms.includes(p))
        aggregatedDetails.paymentTerms.push(p);
    });
    networks.forEach((n) => {
      if (!aggregatedDetails.networks.includes(n))
        aggregatedDetails.networks.push(n);
    });
    signupUrls.forEach((u) => {
      if (!aggregatedDetails.signupUrls.includes(u))
        aggregatedDetails.signupUrls.push(u);
    });

    // Track the best page URL (first one found)
    if (!bestPageUrl) {
      bestPageUrl = probeUrl;
    }
  }

  const found = pagesFound > 0;
  const confidence = found ? calculateConfidence(aggregatedDetails) : 'low';

  return {
    found,
    url: bestPageUrl || normalizedBase,
    details: aggregatedDetails,
    confidence,
    rawText: allRawText.trim().substring(0, 10_000), // Cap raw text at 10KB
  };
}

module.exports = { scanUrl };
