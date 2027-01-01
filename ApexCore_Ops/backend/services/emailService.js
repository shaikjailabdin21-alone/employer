const { getTransporter, isSmtpConfigured } = require('../config/email');
const config = require('../config/environment');

async function sendMail({ to, subject, text, html }) {
  if (!isSmtpConfigured()) {
    if (config.nodeEnv !== 'test') {
      console.warn(`[EmailService] SMTP not configured; email to "${to}" (${subject}) was not transmitted.`);
    }
    return {
      sent: false,
      configured: false,
      reason: 'SMTP credentials are not configured. Configure SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env.',
    };
  }

  try {
    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, configured: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[EmailService] Failed sending "${subject}" to "${to}":`, err.message);
    return { sent: false, configured: true, reason: err.message };
  }
}

function buildBrandTemplate({ title, preheader, bodyHtml, footerNote }) {
  return `
  <!DOCTYPE html>
  <html lang="en">
  <head><meta charset="utf-8" /><title>${title}</title></head>
  <body style="margin:0;padding:0;background:#070d1f;font-family:Segoe UI,Arial,sans-serif;color:#e6eefc;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#070d1f;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#0e1834;border:1px solid #1f3366;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;background:linear-gradient(135deg,#0b1f4d 0%,#1a1847 100%);border-bottom:1px solid #26407f;">
              <div style="font-size:12px;letter-spacing:2px;color:#38bdf8;font-weight:700;text-transform:uppercase;">FULLNESS LABS</div>
              <div style="font-size:22px;font-weight:700;color:#ffffff;margin-top:4px;">ApexCore Ops</div>
              <div style="font-size:12px;color:#93c5fd;margin-top:2px;">One Platform. Complete Control.</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="font-size:13px;color:#94a3b8;margin:0 0 8px 0;">${preheader || ''}</p>
              <h2 style="font-size:20px;margin:0 0 16px 0;color:#f8fafc;">${title}</h2>
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background:#091127;border-top:1px solid #1b2c57;font-size:12px;color:#64748b;">
              ${footerNote || 'This is an automated message from FULLNESS LABS – ApexCore Ops.'}
            </td>
          </tr>
        </table>
      </td></tr>
    </table>
  </body>
  </html>`;
}

async function sendRegistrationDecisionEmail({ to, name, approved, employeeId, reason }) {
  const subject = approved
    ? 'Your ApexCore Ops Account Has Been Approved'
    : 'Update on Your ApexCore Ops Registration';
  const text = approved
    ? `Hello ${name},\n\nYour account has been approved by an Administrator. Your Employee ID is ${employeeId}. You can now log in using the password you registered.`
    : `Hello ${name},\n\nYour registration request was not approved.${reason ? ` Reason: ${reason}` : ''}`;
  const html = buildBrandTemplate({
    title: approved ? 'Account Approved' : 'Registration Not Approved',
    preheader: `Hello ${name}`,
    bodyHtml: approved
      ? `<p style="color:#cbd5e1;line-height:1.6;">Welcome to FULLNESS LABS! Your account has been approved and provisioned with Employee ID <strong style="color:#38bdf8;">${employeeId}</strong>.</p><p style="color:#94a3b8;font-size:13px;">You may now sign in using your registered email or username and the original password you created during registration.</p>`
      : `<p style="color:#cbd5e1;line-height:1.6;">Your registration request for ApexCore Ops was declined by an Administrator.</p>${reason ? `<p style="color:#f8fafc;background:#1e1635;padding:12px;border-radius:8px;border:1px solid #7c3aed;">Reason: ${reason}</p>` : ''}`,
  });
  return sendMail({ to, subject, text, html });
}

module.exports = {
  sendMail,
  sendRegistrationDecisionEmail,
};
