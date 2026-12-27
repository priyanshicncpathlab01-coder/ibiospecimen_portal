import nodemailer from 'nodemailer';
import User from '../models/User.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_HOST) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

/**
 * Emails every active supplier about newly published requests.
 * Never throws: email problems must not block publishing.
 */
export async function notifySuppliersOfNewRequests(requests) {
  try {
    if (process.env.NOTIFY_SUPPLIERS !== 'true' || !requests?.length) return;
    const tx = getTransporter();
    if (!tx) return;

    const suppliers = await User.find({ role: 'supplier', active: true }).select('email').lean();
    if (!suppliers.length) return;

    const appUrl = (process.env.APP_URL || '').replace(/\/$/, '');
    const n = requests.length;
    const subject = `${n} new sourcing request${n === 1 ? '' : 's'} on iBioSpecimen`;
    const lines = requests
      .slice(0, 25)
      .map((r) => `• ${r.requestId}: ${r.specimenType}, ${r.disease}, qty ${r.quantity} (${r.priority} priority)`);
    if (n > 25) lines.push(`…and ${n - 25} more.`);

    const text = [
      'Hello,',
      '',
      `${n} new sourcing request${n === 1 ? ' has' : 's have'} been published on iBioSpecimen:`,
      '',
      ...lines,
      '',
      appUrl ? `View and respond: ${appUrl}/supplier` : 'Log in to your supplier dashboard to respond.',
      '',
      'The iBioSpecimen team',
    ].join('\n');

    // Send in BCC batches so suppliers don't see each other's addresses.
    const emails = suppliers.map((s) => s.email);
    for (let i = 0; i < emails.length; i += 50) {
      await tx.sendMail({
        from: process.env.MAIL_FROM,
        to: process.env.MAIL_FROM,
        bcc: emails.slice(i, i + 50),
        subject,
        text,
      });
    }
  } catch (err) {
    console.error('Supplier notification email failed:', err.message);
  }
}
