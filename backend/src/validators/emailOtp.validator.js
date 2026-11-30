// validators/emailOtp.validator.js
import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);

const optionalPhone = z
  .string()
  .trim()
  .regex(/^\+?[0-9]{10,15}$/, 'Invalid phone number')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const sendEmailSignupOtpSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email,
  password: z.string().min(8).max(72),
  role: z.enum(['HELPER', 'SELLER']),
  phone: optionalPhone,
});

export const verifyEmailSignupOtpSchema = z.object({
  email,
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP 6 digit ka hona chahiye'),
});