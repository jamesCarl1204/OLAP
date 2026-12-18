import 'dotenv/config';

const to = process.argv[2];
if (!to) { console.log('Usage: node testEmail.js you@email.com'); process.exit(1); }

const res = await fetch('https://api.brevo.com/v3/smtp/email', {
  method: 'POST',
  headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
  body: JSON.stringify({
    sender: { name: process.env.MAIL_FROM_NAME, email: process.env.MAIL_FROM_EMAIL },
    to: [{ email: to }],
    subject: 'OLAP test email',
    textContent: 'If you received this message, Brevo is working.',
  }),
});
console.log(res.status, await res.text());
process.exit(0);