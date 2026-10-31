// Small read-only relay between the app and the ZR Express API.
// Phones' browsers block direct calls to api.zrexpress.app (CORS), so the app
// calls /api/zr on the same site and this function forwards the request.
// Your API key and tenant ID are sent from the app's Settings; nothing is stored here.

const ALLOWED = [
  /^parcels\/search$/,                       // list all your parcels
  /^parcels\/[A-Za-z0-9\-]+$/,               // one parcel by id or tracking number
  /^parcels\/[A-Za-z0-9\-]+\/state-history$/ // its status history
];

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ detail: 'Only GET and POST are allowed' });
  }

  const path = String(req.query.path || '').replace(/^\/+/, '');
  if (!ALLOWED.some((re) => re.test(path))) {
    return res.status(400).json({ detail: 'Path not allowed: ' + path });
  }

  const key = req.headers['x-api-key'];
  const tenant = req.headers['x-tenant'];
  if (!key || !tenant) {
    return res.status(401).json({ detail: 'Missing ZR Express API key or tenant ID (set them in the app Settings)' });
  }

  try {
    const r = await fetch('https://api.zrexpress.app/api/v1/' + path, {
      method: req.method,
      headers: {
        'X-Api-Key': key,
        'X-Tenant': tenant,
        Accept: 'application/json',
        'Content-Type': 'application/json'
      },
      body: req.method === 'POST' ? JSON.stringify(req.body || {}) : undefined
    });
    const text = await r.text();
    res.status(r.status);
    res.setHeader('Content-Type', r.headers.get('content-type') || 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    return res.send(text);
  } catch (e) {
    return res.status(502).json({ detail: 'Could not reach ZR Express: ' + e.message });
  }
}
