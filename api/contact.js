const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// In-memory, per-instance rate limit. Serverless instances are ephemeral and
// requests can land on different instances, so this isn't a hard global cap —
// but it stops rapid-fire abuse from the same client hitting a warm instance,
// which is the realistic threat for a low-traffic contact form. A durable
// store (e.g. Upstash Redis) would be the upgrade if this ever needs to be
// bulletproof.
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX = 5;
const hits = globalThis.__firebreakRateLimit || (globalThis.__firebreakRateLimit = new Map());

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length) return fwd.split(',')[0].trim();
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

function checkRateLimit(ip) {
  const now = Date.now();

  // Bound memory on a long-lived warm instance instead of growing forever.
  if (hits.size > 1000) {
    for (const [key, entry] of hits) {
      if (now - entry.start > RATE_LIMIT_WINDOW_MS) hits.delete(key);
    }
  }

  const entry = hits.get(ip);
  if (!entry || now - entry.start > RATE_LIMIT_WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return { limited: false };
  }

  entry.count += 1;
  if (entry.count > RATE_LIMIT_MAX) {
    return { limited: true, retryAfterSec: Math.ceil((entry.start + RATE_LIMIT_WINDOW_MS - now) / 1000) };
  }
  return { limited: false };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rl = checkRateLimit(getClientIp(req));
  if (rl.limited) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
    return;
  }

  const { name, email, package: pkg, message, company } = req.body || {};

  // Honeypot: real visitors never see or fill this field. If it's set, pretend
  // to succeed so the bot doesn't learn to look for a different signal.
  if (company) {
    res.status(200).json({ ok: true });
    return;
  }

  if (!name || !email || !message) {
    res.status(400).json({ error: 'Missing required fields.' });
    return;
  }
  if (typeof email !== 'string' || !EMAIL_RE.test(email)) {
    res.status(400).json({ error: 'That email address doesn’t look right.' });
    return;
  }
  if (String(message).length > 5000) {
    res.status(400).json({ error: 'Message is too long.' });
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL;

  if (!apiKey || !toEmail) {
    console.error('Missing RESEND_API_KEY or CONTACT_TO_EMAIL env var');
    res.status(500).json({ error: 'Server is not configured yet.' });
    return;
  }

  try {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Firebreak <hello@firebreakqa.co.za>',
        to: [toEmail],
        reply_to: email,
        subject: `Firebreak inquiry — ${pkg || 'Not sure yet'}`,
        text: [
          `Name: ${name}`,
          `Email: ${email}`,
          `Interested in: ${pkg || 'Not sure yet'}`,
          '',
          message,
        ].join('\n'),
      }),
    });

    if (!resendRes.ok) {
      const errBody = await resendRes.text();
      console.error('Resend API error', resendRes.status, errBody);
      res.status(502).json({ error: 'Could not send right now. Try again shortly.' });
      return;
    }

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('Unexpected error sending email', err);
    res.status(500).json({ error: 'Unexpected error. Try again shortly.' });
  }
}
