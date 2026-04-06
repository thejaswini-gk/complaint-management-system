// services/emailReplyService.js
// Sends AI-generated reply back to customer using nodemailer

const nodemailer = require('nodemailer');

/**
 * Creates a Gmail SMTP transporter
 */
function createTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL,
      pass: process.env.EMAIL_PASS,
    },
  });
}

/**
 * sendReply({ to, subject, body })
 * Sends the AI-generated reply email to the customer
 */
async function sendReply({ to, subject, body }) {
  if (!process.env.EMAIL || !process.env.EMAIL_PASS) {
    console.warn('[Email Reply] Skipping — EMAIL/EMAIL_PASS not configured.');
    return false;
  }

  if (!to) {
    console.warn('[Email Reply] Skipping — no recipient email address.');
    return false;
  }

  try {
    const transporter = createTransporter();

    const mailOptions = {
      from: `"SupportDesk AI" <${process.env.EMAIL}>`,
      to,
      subject: subject ? `Re: ${subject}` : 'Regarding your complaint — SupportDesk AI',
      text: body,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 8px;">
          <div style="background: #0b0d12; padding: 16px 24px; border-radius: 6px; margin-bottom: 24px;">
            <h2 style="color: white; margin: 0; font-size: 18px;">SupportDesk <span style="color: #e84040;">AI</span></h2>
            <p style="color: #9ca3af; margin: 4px 0 0; font-size: 13px;">Automated Support Response</p>
          </div>
          <div style="color: #374151; line-height: 1.7; font-size: 15px; white-space: pre-line;">${body}</div>
          <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 12px;">
            <p>This is an automated response from SupportDesk AI. A human agent will follow up shortly.</p>
          </div>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log(`[Email Reply] ✅ Reply sent to ${to} — Message ID: ${info.messageId}`);
    return true;

  } catch (error) {
    console.error('[Email Reply] ❌ Failed to send reply:', error.message);
    return false;
  }
}

module.exports = { sendReply };
