// services/emailService.js
// Gmail IMAP listener — reads unseen emails, creates cases, sends AI replies

const Imap = require('imap');
const { simpleParser } = require('mailparser');
const Case = require('../models/Case');
const { analyzeComplaint } = require('./aiService');
const { sendReply } = require('./emailReplyService');

// ── IMAP client factory ───────────────────────────────────────────────────────
function createImapClient() {
  return new Imap({
    user:       process.env.EMAIL,
    password:   process.env.EMAIL_PASS,
    host:       'imap.gmail.com',
    port:       993,
    tls:        true,
    tlsOptions: { rejectUnauthorized: false },
    authTimeout: 10000,
  });
}

// ── Main fetch function ───────────────────────────────────────────────────────
function fetchUnseenEmails() {
  return new Promise((resolve, reject) => {
    const imap = createImapClient();

    imap.once('ready', () => {
      imap.openBox('INBOX', false, (err) => {
        if (err) { imap.end(); return reject(err); }

        imap.search(['UNSEEN'], async (searchErr, results) => {
          if (searchErr) { imap.end(); return reject(searchErr); }

          if (!results || results.length === 0) {
            console.log('[Email] No new emails.');
            imap.end();
            return resolve([]);
          }

          console.log(`[Email] Found ${results.length} unseen email(s).`);

          const createdCases = [];
          const parsePromises = [];

          const fetch = imap.fetch(results, { bodies: '', markSeen: true });

          fetch.on('message', (msg) => {
            const p = new Promise((res) => {
              let rawEmail = '';

              msg.on('body', (stream) => {
                stream.on('data', (chunk) => { rawEmail += chunk.toString('utf8'); });
              });

              msg.once('end', async () => {
                try {
                  const parsed = await simpleParser(rawEmail);

                  const messageId   = parsed.messageId || null;
                  const senderEmail = parsed.from?.value?.[0]?.address || null;
                  const senderName  = parsed.from?.value?.[0]?.name || senderEmail || 'Email Sender';
                  const subject     = parsed.subject || 'No Subject';

                  // Extract plain text body
                  const body = (parsed.text || '')
                    .replace(/\r\n/g, '\n')
                    .replace(/\n{3,}/g, '\n\n')
                    .trim();

                  console.log('\n===== NEW EMAIL RECEIVED =====');
                  console.log('[Email] From   :', senderEmail);
                  console.log('[Email] Subject:', subject);
                  console.log('[Email] Body   :', body.slice(0, 200));
                  console.log('==============================');

                  // ── Skip empty emails ─────────────────────────────────────
                  if (!body.trim()) {
                    console.warn('[Email] Empty body — skipping.');
                    return res(null);
                  }

                  // ── Filter out spam / promotional / notification emails ────
                  const senderAddr  = (senderEmail || '').toLowerCase();
                  const subjectText = (subject || '').toLowerCase();

                  const spamSenders = [
                    'wish.com', 'instagram.com', 'facebook.com',
                    'twitter.com', 'linkedin.com', 'youtube.com',
                    'amazon.com', 'flipkart.com', 'noreply',
                    'no-reply', 'notification', 'newsletter',
                    'mailer', 'offers@', 'deals@', 'promo@',
                    'support@mail', 'security@mail', 'pinterest.com',
                    'snapchat.com', 'tiktok.com', 'quora.com',
                    'medium.com', 'substack.com', 'mailchimp.com',
                  ];

                  const spamSubjects = [
                    'unsubscribe', 'newsletter', 'offer', 'deal',
                    'discount', 'sale', 'promo', 'trending',
                    'new login', 'sign-in', 'verify', 'confirm your',
                    'notification', 'alert', 'reminder', 'invoice',
                    'receipt', 'order confirmation', 'shipping update',
                    'dreaming', 'shop now', 'recommended for you',
                    'flash sale', 'limited time', 'expires soon',
                  ];

                  const isSpam =
                    spamSenders.some(s => senderAddr.includes(s)) ||
                    spamSubjects.some(s => subjectText.includes(s));

                  if (isSpam) {
                    console.log(`[Email] ⏭ Skipping non-complaint email from: ${senderEmail} — "${subject}"`);
                    return res(null);
                  }

                  // ── Deduplication check ───────────────────────────────────
                  if (messageId) {
                    const existing = await Case.findOne({ emailMessageId: messageId });
                    if (existing) {
                      console.log('[Email] Duplicate — already processed:', messageId);
                      return res(null);
                    }
                  }

                  // ── AI analysis ───────────────────────────────────────────
                  console.log('[Email] ✅ Valid complaint email — sending to AI...');
                  const aiResult = await analyzeComplaint(body);

                  // ── Save case to MongoDB ──────────────────────────────────
                  const newCase = new Case({
                    complaintText:  body.slice(0, 5000),
                    customerName:   senderName,
                    product:        subject,
                    senderEmail,
                    subject,
                    source:         'email',
                    emailMessageId: messageId,
                    ...aiResult,
                  });

                  await newCase.save();
                  console.log(`[Email] Case saved: ${newCase._id} | ${aiResult.category} | ${aiResult.severity}`);

                  // ── Send AI reply to customer ─────────────────────────────
                  const sent = await sendReply({
                    to:      senderEmail,
                    subject: subject,
                    body:    aiResult.reply,
                  });

                  if (sent) {
                    newCase.replySent = true;
                    await newCase.save();
                  }

                  createdCases.push(newCase);
                  res(newCase);

                } catch (e) {
                  console.error('[Email] Error processing message:', e.message);
                  res(null);
                }
              });
            });

            parsePromises.push(p);
          });

          fetch.once('error', (e) => console.error('[Email] Fetch error:', e.message));

          fetch.once('end', async () => {
            await Promise.all(parsePromises);
            imap.end();
            resolve(createdCases);
          });
        });
      });
    });

    imap.once('error', (err) => {
      console.error('[Email] IMAP error:', err.message);
      reject(err);
    });

    imap.once('end', () => console.log('[Email] IMAP connection closed.'));

    imap.connect();
  });
}

// ── Polling loop ──────────────────────────────────────────────────────────────
function startEmailListener(intervalMs = 60000) {
  console.log(`[Email] Listener started — polling every ${intervalMs / 1000}s`);

  // Run immediately on startup
  fetchUnseenEmails().catch((e) => console.error('[Email] Initial poll error:', e.message));

  // Then repeat every interval
  setInterval(() => {
    fetchUnseenEmails().catch((e) => console.error('[Email] Poll error:', e.message));
  }, intervalMs);
}

module.exports = { startEmailListener, fetchUnseenEmails };