// Small read-only relay between the app and the E-com Delivery API (https://ecom-dz.com/api_v2).
// Phones' browsers can't call that API directly (CORS), so the app calls /api/ecom on your own site
// and this function forwards the request. Your KEY and Token are sent from the app's Settings; nothing is stored here.

const BASE = 'https://ecom-dz.com/api_v2/';
const ALLOWED = [
  /^test$/,                                   // check the KEY/Token
  /^colis$/,                                  // list your parcels (paged)
  /^colis\/[A-Za-z0-9._-]+$/,                 // one parcel by tracking number
  /^colis\/[A-Za-z0-9._-]+\/(historique|history|tracking|situations|suivi)$/, // its status history, if available
  /^(situations|wilayas|communes|stopdesks)$/ // reference lists
];

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ message: 'Read-only: only GET is allowed' });

  const path = String(req.query.path || '').replace(/^\/+/, '');
  if (!ALLOWED.some((re) => re.test(path))) return res.status(400).json({ message: 'Path not allowed: ' + path });

  const key = req.headers['x-ecom-key'];
  const token = req.headers['x-ecom-token'];
  if (!key || !token) return res.status(401).json({ message: 'Missing E-com Delivery KEY or Token (set them in the app Settings)' });

  // pass through simple query parameters (page, per_page, search…)
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(req.query)) if (k !== 'path' && /^[a-z_]{1,20}$/i.test(k)) qs.set(k, String(v).slice(0, 80));

  try {
    const r = await fetch(BASE + path + (qs.toString() ? '?' + qs : ''), {
      headers: { 'X-API-Key': String(key).trim(), 'X-API-Token': String(token).trim(), Accept: 'application/json' }
    });
    const text = await r.text();
    for (const h of ['X-RateLimit-Remaining-1min', 'X-RateLimit-Remaining-1h', 'X-RateLimit-Remaining-24h', 'Retry-After']) {
      const v = r.headers.get(h); if (v != null) res.setHeader(h, v);
    }
    res.setHeader('Access-Control-Expose-Headers', 'X-RateLimit-Remaining-1min, X-RateLimit-Remaining-1h, X-RateLimit-Remaining-24h, Retry-After');
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(r.status).send(text);
  } catch (e) {
    return res.status(502).json({ message: 'Could not reach E-com Delivery: ' + e.message });
  }
}
