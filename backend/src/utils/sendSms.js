import { isProd } from '../config/env.js';

const APP = () => process.env.APP_NAME || 'App';

export async function sendOtpSms(to, otp, purpose, minutes) {
  const mode = process.env.SMS_MODE || 'dev';
  const body = `${APP()} OTP: ${otp}. Valid for ${minutes} min. Do not share it with anyone.`;

  if (mode === 'dev') {
    if (isProd && process.env.ALLOW_DEV_OTP !== 'true') {
      throw new Error('SMS_MODE=dev is not allowed in production');
    }
    console.log('\n=========== DEV OTP SMS ===========');
    console.log(`To: ${to}\nPurpose: ${purpose}\nOTP: ${otp}`);
    console.log('===================================\n');
    return;
  }

  // Twilio REST API (HTTPS), koi npm package nahi chahiye
  if (mode === 'twilio') {
    const sid = process.env.TWILIO_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_PHONE;

    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ To: to, From: from, Body: body }),
    });

    if (!res.ok) {
      throw new Error(`Twilio error ${res.status}: ${await res.text()}`);
    }
    return;
  }

  throw new Error(`Unknown SMS_MODE: ${mode}`);
}