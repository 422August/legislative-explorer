// api/image-proxy.js
// Strict allowlisted CORS proxy for official Legislative Yuan legislator portraits.

const ALLOWED_HOSTS = new Set([
  'www.ly.gov.tw',
  'ly.gov.tw',
  'lis.ly.gov.tw',
  'ppg.ly.gov.tw',
  'v2.ly.govapi.tw'
]);

export default async function handler(req, res) {
  const rawUrl = req.query && req.query.url ? String(req.query.url) : '';
  if (!rawUrl) {
    return res.status(400).json({ error: 'Missing url parameter' });
  }

  let target;
  try {
    target = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'Invalid URL' });
  }

  if (target.protocol !== 'https:' && target.protocol !== 'http:') {
    return res.status(400).json({ error: 'Unsupported protocol' });
  }

  if (!ALLOWED_HOSTS.has(target.hostname.toLowerCase())) {
    return res.status(403).json({ error: 'Host not allowed' });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const cleanUrl = target.toString().replace(/^(https?:\/\/[^/]+)\/+/, '$1/');
    const upstream = await fetch(cleanUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LYDB-ShareCard/1.0)'
      }
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      return res.status(upstream.status).end();
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      return res.status(415).json({ error: 'Not an image' });
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('[image-proxy] Upstream fetch error:', err.message);
    return res.status(502).end();
  }
}
