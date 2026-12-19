import { DEFAULT_CONTACT_EMAIL } from '../src/config/contactDefaults.js';
import { validateContactSubmission } from '../src/utils/contactValidation.js';
import { getClientIp, createRateLimiter } from '../src/utils/rateLimit.js';

const { checkRateLimit, resetRateLimitState } = createRateLimiter({
  windowMs: 600_000,
  maxRequests: 5,
  maxTrackedIps: 1000,
});

export { checkRateLimit, getClientIp, resetRateLimitState };

export function escapeHtml(raw = '') {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseRequestBody(body) {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return null;
    }
  }
  return typeof body === 'object' ? body : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const rate = checkRateLimit(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({ error: 'Too many contact requests. Please try again later.' });
  }

  const parsedBody = parseRequestBody(req.body);
  if (!parsedBody) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const validation = validateContactSubmission(parsedBody);
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  const { name, email, topic, message, referenceCode } = validation.data;
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const toEmail = (process.env.CONTACT_TO_EMAIL || DEFAULT_CONTACT_EMAIL).trim();
  const fromEmail = (process.env.CONTACT_FROM_EMAIL || 'Reelist Support <onboarding@resend.dev>').trim();

  if (!resendKey) {
    return res.status(200).json({
      delivered: false,
      reason: 'Email forwarding provider is not configured (RESEND_API_KEY missing).',
    });
  }

  const subjectPrefix = `[Reelist ${topic}]`;
  const refSuffix = referenceCode ? ` (${referenceCode})` : '';
  const subject = `${subjectPrefix} ${name}${refSuffix}`;

  const textBody = [
    `New Reelist Support / Feedback Submission`,
    `----------------------------------------`,
    referenceCode ? `Reference : ${referenceCode}` : null,
    `Topic     : ${topic}`,
    `From Name : ${name}`,
    `Reply-To  : ${email}`,
    `Sent At   : ${new Date().toISOString()}`,
    ``,
    `Message:`,
    message,
  ]
    .filter((line) => line !== null)
    .join('\n');

  const htmlBody = `
    <div style="font-family:Inter,system-ui,sans-serif;max-width:600px;margin:0 auto;padding:20px;background:#0f172a;color:#f8fafc;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#e8b54d;">New Reelist ${escapeHtml(topic)}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;margin-bottom:16px;">
        ${referenceCode ? `<tr><td style="padding:4px 0;color:#94a3b8;">Reference:</td><td style="padding:4px 0;font-family:monospace;color:#e8b54d;">${escapeHtml(referenceCode)}</td></tr>` : ''}
        <tr><td style="padding:4px 0;color:#94a3b8;">Topic:</td><td style="padding:4px 0;">${escapeHtml(topic)}</td></tr>
        <tr><td style="padding:4px 0;color:#94a3b8;">Name:</td><td style="padding:4px 0;">${escapeHtml(name)}</td></tr>
        <tr><td style="padding:4px 0;color:#94a3b8;">Email:</td><td style="padding:4px 0;"><a href="mailto:${escapeHtml(email)}" style="color:#93c5fd;">${escapeHtml(email)}</a></td></tr>
      </table>
      <div style="padding:14px;background:#1e293b;border-radius:8px;white-space:pre-wrap;line-height:1.6;color:#e2e8f0;">${escapeHtml(message)}</div>
    </div>
  `.trim();

  try {
    const upstreamRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });

    if (!upstreamRes.ok) {
      return res.status(502).json({
        delivered: false,
        error: 'Email delivery provider rejected the message.',
      });
    }

    const resData = await upstreamRes.json().catch(() => ({}));
    return res.status(200).json({
      delivered: true,
      id: resData?.id || null,
    });
  } catch {
    return res.status(502).json({
      delivered: false,
      error: 'Could not reach email delivery provider.',
    });
  }
}
