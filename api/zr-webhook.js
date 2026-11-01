// ZR Express webhook -> push notification on your phone when a client cancels an order.
//
// ZR Express calls this address every time a parcel changes status (webhooks are sent through Svix).
// The address registered at ZR carries your phone's push subscription (?s=...), so no database is needed.
//
// Vercel environment variables (Project -> Settings -> Environment Variables), shown in the app's Settings:
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  push keys created by the app
//   ZR_API_KEY, ZR_TENANT                to read the cancellation reason from ZR
//   ZR_WEBHOOK_SECRET (optional)         the "whsec_..." signing secret from ZR's webhook page

import crypto from 'crypto';

const DELIVERED = (n) => /(livre|delivered|encaiss)/.test(n) && !/(nonlivr|notdeliver|echec|failed|livreur|enlivraison|retour|return|annul|cancel)/.test(n);
const CANCEL = /(annul|cancel|refus|retour|return|abandon|supprim|echec|failed|nonlivr|notdeliver)/;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\s_\-]+/g, '');
const pick = (o, ...ks) => { for (const k of ks) { const v = k.split('.').reduce((a, x) => (a == null ? a : a[x]), o); if (v != null && v !== '') return v; } return undefined; };

async function readRaw(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  const chunks = [];
  for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks).toString('utf8');
}

// Standard Webhooks / Svix signature check
function verify(raw, headers, secret) {
  const id = headers['svix-id'] || headers['webhook-id'];
  const ts = headers['svix-timestamp'] || headers['webhook-timestamp'];
  const sig = headers['svix-signature'] || headers['webhook-signature'];
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 600) return false;
  const key = Buffer.from(String(secret).replace(/^whsec_/, ''), 'base64');
  const expected = crypto.createHmac('sha256', key).update(`${id}.${ts}.${raw}`).digest('base64');
  return String(sig).split(' ').some((p) => {
    const v = p.includes(',') ? p.split(',')[1] : p;
    return v && v.length === expected.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(expected));
  });
}

async function zr(path) {
  const r = await fetch('https://api.zrexpress.app/api/v1/' + path, {
    headers: { 'X-Api-Key': process.env.ZR_API_KEY, 'X-Tenant': process.env.ZR_TENANT, Accept: 'application/json' }
  });
  if (!r.ok) throw new Error('ZR ' + r.status);
  return r.json();
}

// Looks for the cancellation reason on the parcel and in its latest status change
export function findReason(parcel, history) {
  const keys = ['cancellationReason', 'cancelReason', 'refusalReason', 'returnReason', 'failureReason', 'failedReason', 'reason', 'motif', 'lastStateComment', 'stateComment', 'lastComment', 'comment'];
  const val = (o) => {
    if (!o || typeof o !== 'object') return '';
    for (const k of keys) {
      let v = o[k];
      if (v && typeof v === 'object') v = v.name || v.label || v.description || v.text || '';
      if (v && String(v).trim()) return String(v).trim();
    }
    return '';
  };
  const list = Array.isArray(history) ? history : (history && (history.items || history.data || history.results)) || [];
  const latest = [...list].sort((a, b) => Date.parse(b.createdAt || b.date || 0) - Date.parse(a.createdAt || a.date || 0));
  for (const h of latest.slice(0, 3)) {
    const r = val(h) || val(h.newState) || '';
    if (r) return r;
    const d = h.newState && h.newState.description, n = h.newState && h.newState.name;
    if (d && norm(d) !== norm(n)) return d;
  }
  return val(parcel) || val(parcel && parcel.state) || '';
}

async function sendPush(sub, payload) {
  const webpush = (await import('web-push')).default;
  webpush.setVapidDetails('mailto:urban-drip@example.com', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  return webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 24 * 3600, urgency: 'high' });
}

export default async function handler(req, res) {
  const env = process.env;
  if (req.method === 'GET') {
    // the app's "Check setup" button
    return res.status(200).json({
      vapid: !!(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY), publicKey: env.VAPID_PUBLIC_KEY || '',
      zr: !!(env.ZR_API_KEY && env.ZR_TENANT), secret: !!env.ZR_WEBHOOK_SECRET
    });
  }
  if (req.method !== 'POST') return res.status(405).end();

  let sub;
  try { sub = JSON.parse(Buffer.from(String(req.query.s || ''), 'base64url').toString('utf8')); } catch (_) { sub = null; }
  if (!sub || !sub.endpoint) return res.status(400).json({ detail: 'Missing phone link (?s=...)' });
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return res.status(500).json({ detail: 'Push keys missing on Vercel' });

  const raw = await readRaw(req);

  if (req.query.test) {
    await sendPush(sub, { title: 'Urban Drip', body: 'Notifications are working. You will be told when an order is delivered or cancelled.', tag: 'test', url: './' });
    return res.status(200).json({ ok: true });
  }

  if (env.ZR_WEBHOOK_SECRET && !verify(raw, req.headers, env.ZR_WEBHOOK_SECRET)) return res.status(401).json({ detail: 'Bad signature' });

  let body = {};
  try { body = JSON.parse(raw || '{}'); } catch (_) {}
  const data = pick(body, 'data.parcel', 'data', 'payload.parcel', 'payload', 'parcel') || body;
  const parcelId = pick(data, 'parcelId', 'id', 'parcel.id') || pick(body, 'parcelId');
  let tracking = pick(data, 'trackingNumber', 'tracking', 'parcel.trackingNumber') || pick(body, 'trackingNumber');
  let state = pick(data, 'newState.name', 'newStateName', 'state.name', 'stateName', 'status', 'state') || pick(body, 'newState.name', 'newStateName');
  if (state && typeof state === 'object') state = state.name || '';

  let parcel = data, history = data.stateHistory || null;
  const canAsk = env.ZR_API_KEY && env.ZR_TENANT && (parcelId || tracking);
  // which alerts this phone wants: n=d (delivered), n=c (cancelled); old links without n get both
  const want = req.query.n == null ? 'dc' : String(req.query.n);
  if (canAsk && (!state || !tracking || CANCEL.test(norm(state)) || DELIVERED(norm(state)))) {
    try { parcel = Object.assign({}, data, await zr('parcels/' + encodeURIComponent(parcelId || tracking))); } catch (_) {}
    tracking = tracking || parcel.trackingNumber;
    state = state || pick(parcel, 'state.name', 'stateName') || '';
  }
  const customer = pick(parcel, 'customer.name', 'customerName') || '';
  const products = (parcel.orderedProducts || parcel.products || []).map((p) => p.productName || p.name).filter(Boolean).join(', ');
  const push = async (payload) => {
    try { await sendPush(sub, payload); }
    catch (e) {
      // 404/410: this phone's link expired; ZR will keep retrying otherwise
      if (e && (e.statusCode === 404 || e.statusCode === 410)) return res.status(200).json({ ok: false, expired: true });
      return res.status(500).json({ detail: 'Push failed: ' + (e && e.message) });
    }
    return null;
  };

  if (DELIVERED(norm(state))) {
    if (!want.includes('d')) return res.status(200).json({ ok: true, skipped: 'delivered alerts off' });
    const amount = Number(pick(parcel, 'amount', 'totalAmount')) || 0;
    const r = await push({
      title: `Order delivered${customer ? ' to ' + customer : ''}`,
      body: [products || tracking, amount ? amount.toLocaleString('fr-DZ') + ' DA' : ''].filter(Boolean).join('\n'),
      tag: 'deliv-' + (tracking || parcelId),
      url: './?tab=orders&order=' + encodeURIComponent(tracking || '')
    });
    return r || res.status(200).json({ ok: true, delivered: true });
  }

  // cancellations / refusals, not every status change
  if (!want.includes('c')) return res.status(200).json({ ok: true, skipped: 'cancel alerts off' });
  if (!CANCEL.test(norm(state)) || /retourneauvendeur|returnedto|retourrecu|returnreceived/.test(norm(state))) return res.status(200).json({ ok: true, skipped: state || 'no state' });

  if (canAsk && !history) { try { history = await zr('parcels/' + encodeURIComponent(parcel.id || parcelId || tracking) + '/state-history'); } catch (_) {} }
  const reason = findReason(parcel, history);
  const r = await push({
    title: `Order cancelled${customer ? ' by ' + customer : ''}`,
    body: [products || tracking, 'Reason: ' + (reason || 'not given on ZR')].filter(Boolean).join('\n'),
    tag: 'cancel-' + (tracking || parcelId),
    url: './?tab=orders&order=' + encodeURIComponent(tracking || '')
  });
  return r || res.status(200).json({ ok: true, reason });
}
