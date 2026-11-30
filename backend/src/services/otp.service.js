import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import { query, withTransaction } from '../config/db.js';
import { conflict, unauthorized } from '../utils/AppError.js';
import { sendOtpSms } from '../utils/sendSms.js';
import { createUserTx, issueTokens, publicUser } from './auth.service.js';

const OTP_TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
const COOLDOWN_SEC = 60;

const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

const hashOtp = (phone, purpose, otp) =>
  crypto.createHash('sha256').update(`${phone}:${purpose}:${otp}`).digest('hex');

// Kitne second baad naya OTP maang sakte hain (0 = abhi maang sakte ho)
async function cooldownLeft(phone, purpose) {
  const { rows } = await query(
    'SELECT created_at FROM auth_otps WHERE phone = $1 AND purpose = $2',
    [phone, purpose],
  );
  if (!rows[0]) return 0;
  const waited = (Date.now() - new Date(rows[0].created_at).getTime()) / 1000;
  return waited < COOLDOWN_SEC ? Math.ceil(COOLDOWN_SEC - waited) : 0;
}

async function saveAndSend(phone, purpose, payload) {
  const otp = generateOtp();

  await query(
    `INSERT INTO auth_otps (phone, purpose, otp_hash, payload, expires_at)
     VALUES ($1, $2, $3, $4::jsonb, now() + make_interval(mins => $5))
     ON CONFLICT (phone, purpose) DO UPDATE SET
       otp_hash = EXCLUDED.otp_hash,
       payload = EXCLUDED.payload,
       expires_at = EXCLUDED.expires_at,
       attempts = 0,
       created_at = now()`,
    [phone, purpose, hashOtp(phone, purpose, otp), payload ? JSON.stringify(payload) : null, OTP_TTL_MIN],
  );

  try {
    await sendOtpSms(phone, otp, purpose, OTP_TTL_MIN);
  } catch (err) {
    // SMS nahi gaya to row hata do, warna user 60 second ke liye atak jayega
    await query('DELETE FROM auth_otps WHERE phone = $1 AND purpose = $2', [phone, purpose]);
    console.error('[otp] sms send failed:', err.message);
    throw err;
  }
}

// OTP check karta hai. Galat ho to attempts badhata hai (transaction ke bahar,
// taaki error throw hone par bhi count save ho).
async function checkOtp(phone, purpose, otp) {
  const { rows } = await query(
    'SELECT * FROM auth_otps WHERE phone = $1 AND purpose = $2',
    [phone, purpose],
  );
  const rec = rows[0];
  if (!rec) throw unauthorized('OTP_NOT_FOUND', 'OTP not found, please request a new one');

  if (new Date(rec.expires_at) < new Date()) {
    await query('DELETE FROM auth_otps WHERE id = $1', [rec.id]);
    throw unauthorized('OTP_EXPIRED', 'OTP has expired, please request a new one');
  }

  if (rec.attempts >= MAX_ATTEMPTS) {
    await query('DELETE FROM auth_otps WHERE id = $1', [rec.id]);
    throw unauthorized('OTP_LOCKED', 'Too many wrong attempts, please request a new OTP');
  }

  const incoming = Buffer.from(hashOtp(phone, purpose, otp));
  const stored = Buffer.from(rec.otp_hash);
  const match = incoming.length === stored.length && crypto.timingSafeEqual(incoming, stored);

  if (!match) {
    await query('UPDATE auth_otps SET attempts = attempts + 1 WHERE id = $1', [rec.id]);
    throw unauthorized('OTP_INVALID', 'Incorrect OTP');
  }

  return rec;
}

// ---------- SIGNUP ----------

export async function sendSignupOtp({ name, email, phone, password, role }) {
  const emailExists = await query('SELECT 1 FROM users WHERE lower(email) = $1', [email]);
  if (emailExists.rowCount) throw conflict('EMAIL_TAKEN', 'Email is already registered');

  const phoneExists = await query('SELECT 1 FROM users WHERE phone = $1', [phone]);
  if (phoneExists.rowCount) throw conflict('PHONE_TAKEN', 'Phone number is already registered');

  const wait = await cooldownLeft(phone, 'signup');
  if (wait) throw conflict('OTP_COOLDOWN', `Please wait ${wait} seconds before requesting another OTP`);

  const passwordHash = await bcrypt.hash(password, 12);
  await saveAndSend(phone, 'signup', { name, email, passwordHash, role });
}

export async function verifySignupOtp({ phone, otp }, userAgent) {
  const rec = await checkOtp(phone, 'signup', otp);
  const { name, email, passwordHash, role } = rec.payload;

  return withTransaction(async (c) => {
    // OTP sirf ek baar use ho sakta hai (do requests ek saath aayein to ek hi jeetega)
    const del = await c.query('DELETE FROM auth_otps WHERE id = $1 RETURNING id', [rec.id]);
    if (!del.rowCount) throw unauthorized('OTP_NOT_FOUND', 'OTP not found, please request a new one');

    const user = await createUserTx(c, {
      name,
      email,
      phone,
      hash: passwordHash,
      role,
      phoneVerified: true,
    });
    return { user: publicUser(user), ...(await issueTokens(c, user, userAgent)) };
  });
}

// ---------- LOGIN ----------

export async function sendLoginOtp({ phone }) {
  // Response hamesha same rehta hai, taaki koi check na kar sake ki number registered hai ya nahi
  const { rows } = await query('SELECT id, status FROM users WHERE phone = $1', [phone]);
  const user = rows[0];
  if (!user || user.status !== 'ACTIVE') return;

  if (await cooldownLeft(phone, 'login')) return;

  await saveAndSend(phone, 'login', null);
}

export async function verifyLoginOtp({ phone, otp }, userAgent) {
  const rec = await checkOtp(phone, 'login', otp);

  return withTransaction(async (c) => {
    const del = await c.query('DELETE FROM auth_otps WHERE id = $1 RETURNING id', [rec.id]);
    if (!del.rowCount) throw unauthorized('OTP_NOT_FOUND', 'OTP not found, please request a new one');

    const { rows } = await c.query('SELECT * FROM users WHERE phone = $1', [phone]);
    const user = rows[0];
    if (!user || user.status !== 'ACTIVE') {
      throw unauthorized('ACCOUNT_INACTIVE', 'Account is not active');
    }

    await c.query('UPDATE users SET phone_verified = true WHERE id = $1', [user.id]);
    return { user: publicUser(user), ...(await issueTokens(c, user, userAgent)) };
  });
}