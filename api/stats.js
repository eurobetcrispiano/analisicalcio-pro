// api/stats.js - Serverless Function Vercel (CommonJS)
// Proxy per dati calcistici 100% depurato da scommesse, quote e bookmaker

const FORBIDDEN_KEY_REGEX = /odds|bookmaker|bet|forecast|prediction|verdict|verdetto|vertex|eurobet|confidence/i;

const ALLOWED_TYPES = new Set([
  'matches',
  'standings',
  'player-stats',
  'h2h',
  'injuries',
  'fixture-details'
]);

const SAFE_PARAM_NAMES = [
  'type',
  'leagueId',
  'season',
  'limit',
  'fixtureId',
  'team1',
  'team2',
  'homeTeamId',
  'awayTeamId',
  'teamId',
  'date',
  'last'
];

function sanitizeData(data, seen = new WeakSet()) {
  if (data === null || typeof data !== 'object') {
    return data;
  }
  if (seen.has(data)) {
    return data;
  }
  seen.add(data);

  if (Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      data[i] = sanitizeData(data[i], seen);
    }
    return data;
  }

  const keys = Object.keys(data);
  for (const key of keys) {
    if (FORBIDDEN_KEY_REGEX.test(key)) {
      delete data[key];
    } else {
      data[key] = sanitizeData(data[key], seen);
    }
  }
  return data;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const query = req.query || {};
  const type = typeof query.type === 'string' ? query.type.trim() : '';

  if (!ALLOWED_TYPES.has(type)) {
    return res.status(400).json({
      ok: false,
      error: 'Bad Request: type must be one of matches, standings, player-stats, h2h, injuries, fixture-details'
    });
  }

  const baseUrl = (process.env.STATS_FEED_BASE_URL || 'https://bet-pron-dati-v4-0.vercel.app').replace(/\/+$/, '');
  const targetUrl = new URL(`${baseUrl}/api/data-access`);

  for (const param of SAFE_PARAM_NAMES) {
    if (typeof query[param] === 'string' && query[param].trim().length > 0) {
      targetUrl.searchParams.set(param, query[param].trim());
    }
  }

  // Supporto bidirezionale per H2H (team1/team2 <-> homeTeamId/awayTeamId)
  if (type === 'h2h') {
    if (query.team1 && !targetUrl.searchParams.has('homeTeamId')) {
      targetUrl.searchParams.set('homeTeamId', String(query.team1).trim());
    }
    if (query.team2 && !targetUrl.searchParams.has('awayTeamId')) {
      targetUrl.searchParams.set('awayTeamId', String(query.team2).trim());
    }
    if (query.homeTeamId && !targetUrl.searchParams.has('team1')) {
      targetUrl.searchParams.set('team1', String(query.homeTeamId).trim());
    }
    if (query.awayTeamId && !targetUrl.searchParams.has('team2')) {
      targetUrl.searchParams.set('team2', String(query.awayTeamId).trim());
    }
  }

  const headers = {
    'Accept': 'application/json',
    'User-Agent': 'AnalisiCalcio-StatsProxy/1.0'
  };

  if (process.env.STATS_FEED_API_KEY) {
    headers['x-api-key'] = process.env.STATS_FEED_API_KEY;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const upstreamRes = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!upstreamRes.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(502).json({
        ok: false,
        error: `Upstream returned status ${upstreamRes.status}`,
        data: []
      });
    }

    const rawData = await upstreamRes.json();
    const cleanData = sanitizeData(rawData);

    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.status(200).json(cleanData);
  } catch (err) {
    clearTimeout(timeoutId);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const isTimeout = err.name === 'AbortError';
    return res.status(502).json({
      ok: false,
      error: isTimeout ? 'Upstream request timed out' : 'Upstream communication error',
      data: []
    });
  }
};
