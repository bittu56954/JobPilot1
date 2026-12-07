const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const user = process.env.SMTP_USER || process.env.EMAIL_USER;
  const pass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

  if (!user || !pass) {
    return null;
  }

  const transportConfig = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user, pass },
  };
  if (!process.env.SMTP_HOST && process.env.SMTP_SERVICE) {
    transportConfig.service = process.env.SMTP_SERVICE;
  }

  transporter = nodemailer.createTransport(transportConfig);

  return transporter;
}

/**
 * Send application confirmation email to the user's connected Naukri email address.
 * Never throws so it never interrupts the background auto-apply runner.
 */
async function sendApplicationConfirmationEmail({
  toEmail,
  jobTitle,
  company,
  location,
  matchScore,
  referenceId,
  jobUrl,
}) {
  try {
    if (!toEmail || !toEmail.includes('@')) return { sent: false, reason: 'invalid_email' };

    const mailTransporter = getTransporter();
    if (!mailTransporter) {
      console.warn('[EmailService] SMTP_USER / SMTP_PASS not configured in backend/.env. Skipping confirmation email.');
      return { sent: false, reason: 'smtp_not_configured' };
    }

    const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER || process.env.EMAIL_USER;
    const subject = `Application Confirmed: ${jobTitle} at ${company} | JobPilot AI`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
        <div style="background: #0f172a; color: #ffffff; padding: 20px 24px;">
          <h2 style="margin: 0; font-size: 18px;">JobPilot AI — Application Confirmed</h2>
        </div>
        <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
          <p style="margin-top: 0;">Your resume and profile have been genuinely submitted to:</p>
          <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Job Title:</strong></td><td style="padding: 6px 0;">${jobTitle}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Company:</strong></td><td style="padding: 6px 0;">${company}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Location:</strong></td><td style="padding: 6px 0;">${location || 'India'}</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Resume Match:</strong></td><td style="padding: 6px 0;">${matchScore}%</td></tr>
            <tr><td style="padding: 6px 0; color: #64748b;"><strong>Reference ID:</strong></td><td style="padding: 6px 0; font-family: monospace;">${referenceId || 'VERIFIED'}</td></tr>
          </table>
          ${jobUrl ? `<p><a href="${jobUrl}" style="display: inline-block; background: #10b981; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: bold;">View Job on Naukri.com</a></p>` : ''}
          <p style="font-size: 12px; color: #64748b; margin-top: 24px;">This confirmation was sent to your connected Naukri login email (${toEmail}).</p>
        </div>
      </div>
    `;

    await mailTransporter.sendMail({
      from: `"JobPilot AI" <${fromAddress}>`,
      to: toEmail,
      subject,
      html,
    });

    console.log(`[EmailService] Confirmation email sent to ${toEmail} for "${jobTitle}" at ${company}`);
    return { sent: true };
  } catch (err) {
    console.warn(`[EmailService] Failed to send confirmation email to ${toEmail}:`, err.message);
    return { sent: false, reason: err.message };
  }
}

module.exports = {
  sendApplicationConfirmationEmail,
};
