const SERPAPI_BASE_URL = (process.env.SERPAPI_BASE_URL || 'https://serpapi.com').replace(
  /\/+$/,
  ''
);

function json(data, status = 200) {
  return Response.json(data, { status });
}

function isPrivateHostname(host) {
  const h = String(host || '').toLowerCase().trim();
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h.startsWith('fc') ||
    h.startsWith('fd') ||
    h.startsWith('fe80:')
  ) {
    return true;
  }
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function validatePublicUrl(raw) {
  let parsed;
  try {
    parsed = new URL(String(raw || '').trim());
  } catch {
    return { error: 'Please provide a valid http/https image URL.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { error: 'Only http:// and https:// URLs are allowed.' };
  }
  if (isPrivateHostname(parsed.hostname)) {
    return { error: 'Private or local URLs are not allowed.' };
  }
  return { url: parsed.toString() };
}

export function extractLensSignals(matches) {
  const scamTerms = ['scam', 'fake', 'hoax', 'fraud', 'fact check', 'fact-check', 'debunk', 'phishing', 'deepfake', 'ai-generated', 'ai generated', 'synthetic', 'midjourney', 'sora', 'dall-e', 'stable diffusion'];
  const credibleDomains = ['reuters.com', 'apnews.com', 'bbc.com', 'bbc.co.uk', 'wikipedia.org', 'thehindu.com', 'indianexpress.com', 'ndtv.com', 'nytimes.com', 'theguardian.com', 'gov.in', 'nic.in', 'nasa.gov'];
  const stockTerms = ['shutterstock', 'gettyimages', 'istockphoto', 'adobe stock', 'unsplash', 'pexels'];
  let scamHits = 0;
  let credibleHits = 0;
  let stockHits = 0;
  for (const m of matches) {
    const text = `${m.title || ''} ${m.source || ''} ${m.link || ''}`.toLowerCase();
    if (scamTerms.some((t) => text.includes(t))) scamHits += 1;
    if (credibleDomains.some((d) => text.includes(d))) credibleHits += 1;
    if (stockTerms.some((t) => text.includes(t))) stockHits += 1;
  }
  return { scamHits, credibleHits, stockHits };
}

export async function searchGoogleLens(imageUrl, { matchType = 'all', limit = 6, timeoutMs = 8000 } = {}) {
  const apiKey = (process.env.SERPAPI_KEY || '').trim();
  if (!apiKey) {
    return { error: 'SERPAPI_KEY is not configured on Vercel.', code: 'NO_SERPAPI', status: 503 };
  }
  const check = validatePublicUrl(imageUrl);
  if (check.error) return { error: check.error, code: 'BLOCKED_URL', status: 400 };

  const params = new URLSearchParams({
    engine: 'google_lens',
    url: check.url,
    api_key: apiKey,
  });
  if (['exact_matches', 'visual_matches', 'products'].includes(matchType)) {
    params.set('type', matchType);
  }

  try {
    const res = await fetch(`${SERPAPI_BASE_URL}/search.json?${params.toString()}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 429) {
      return { error: 'SerpApi quota or rate limit reached.', code: 'RATE_LIMITED', status: 429 };
    }
    if (res.status === 401 || res.status === 403) {
      return { error: 'SerpApi authentication failed. Check SERPAPI_KEY.', code: 'AUTH_ERROR', status: 502 };
    }
    if (!res.ok) {
      return { error: `SerpApi returned HTTP ${res.status}.`, code: 'LENS_UPSTREAM', status: 502 };
    }
    const data = await res.json();
    const raw = data.exact_matches || data.visual_matches || [];
    const matches = raw.slice(0, Math.max(1, Math.min(Number(limit) || 6, 20))).map((m) => ({
      position: m.position ?? null,
      title: String(m.title || ''),
      link: String(m.link || ''),
      source: String(m.source || ''),
      thumbnail: String(m.thumbnail || ''),
    }));
    return {
      engine: 'serpapi-google-lens',
      total: raw.length,
      matches,
      signals: extractLensSignals(matches),
    };
  } catch (err) {
    return {
      error: `SerpApi timeout/error: ${err instanceof Error ? err.message : 'Unknown error'}`,
      code: 'LENS_TIMEOUT',
      status: 504,
    };
  }
}

export async function OPTIONS() {
  return new Response(null, { status: 204 });
}

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const imageUrl = String(body.image_url || body.url || '').trim();
  if (!imageUrl) {
    return json(
      {
        error:
          'Provide a public image_url for Google Lens lookup. Private uploaded files are not sent to third-party public hosts.',
        code: 'BAD_INPUT',
      },
      400
    );
  }
  const result = await searchGoogleLens(imageUrl, {
    matchType: String(body.type || 'all').trim(),
    limit: Number(body.limit || 6),
    timeoutMs: 12000,
  });
  if (result.error) return json({ error: result.error, code: result.code }, result.status);
  return json(result, 200);
}
