// utils/sendEmail.js
// EMAIL_MODE = dev | gmail | brevo

const MODE = (process.env.EMAIL_MODE || 'dev').toLowerCase();
const IS_PROD = process.env.NODE_ENV === 'production';

function buildOtpContent(otp, minutes) {
  const subject = `Aapka verification code: ${otp}`;
  const text = `Aapka verification code ${otp} hai. Ye ${minutes} minute tak valid hai. Agar aapne ye request nahi ki, to is email ko ignore karein.`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:16px">
      <h2 style="margin:0 0 12px">Email verification</h2>
      <p>Aapka verification code:</p>
      <p style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:12px 0">${otp}</p>
      <p>Ye code <b>${minutes} minute</b> tak valid hai.</p>
      <p style="color:#666;font-size:12px">Agar aapne ye request nahi ki, to is email ko ignore karein.</p>
    </div>`;
  return { subject, text, html };
}

async function sendViaBrevo({ to, subject, text, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.EMAIL_FROM;
  const fromName = process.env.EMAIL_FROM_NAME || 'App';
  if (!apiKey || !fromEmail) {
    throw new Error('BREVO_API_KEY / EMAIL_FROM env missing');
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Brevo send failed (${res.status}): ${body.slice(0, 300)}`);
  }
}

async function sendViaGmail({ to, subject, text, html }) {
  if (IS_PROD) {
    throw new Error('EMAIL_MODE=gmail sirf local ke liye hai (Render free par SMTP blocked hai)');
  }
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error('GMAIL_USER / GMAIL_APP_PASSWORD env missing');

  const { default: nodemailer } = await import('nodemailer');
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"${process.env.EMAIL_FROM_NAME || 'App'}" <${process.env.EMAIL_FROM || user}>`,
    to,
    subject,
    text,
    html,
  });
}

function sendViaDev({ to, subject, text }) {
  if (IS_PROD && process.env.ALLOW_DEV_OTP !== 'true') {
    throw new Error('EMAIL_MODE=dev production me allowed nahi hai (ALLOW_DEV_OTP=true set karo sirf testing ke liye)');
  }
  console.log('\n[DEV EMAIL] ------------------------------');
  console.log('To     :', to);
  console.log('Subject:', subject);
  console.log('Body   :', text);
  console.log('------------------------------------------\n');
}

export async function sendEmail({ to, subject, text, html }) {
  switch (MODE) {
    case 'brevo':
      return sendViaBrevo({ to, subject, text, html });
    case 'gmail':
      return sendViaGmail({ to, subject, text, html });
    case 'dev':
      return sendViaDev({ to, subject, text, html });
    default:
      throw new Error(`Unknown EMAIL_MODE: ${MODE}`);
  }
}

export async function sendOtpEmail(to, otp, minutes = 10) {
  const { subject, text, html } = buildOtpContent(otp, minutes);
  return sendEmail({ to, subject, text, html });
}