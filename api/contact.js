const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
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
        from: 'Firebreak <onboarding@resend.dev>',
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
