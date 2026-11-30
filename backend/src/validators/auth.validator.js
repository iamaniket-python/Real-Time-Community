import { z } from 'zod';

export const passwordField = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Password is too long') // bcrypt ignores anything past 72 bytes
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

export const nameField = z.string().trim().min(2).max(100);

export const emailField = z.string().trim().toLowerCase().email().max(254);

// ADMIN can never be self-registered. SELLER and DELIVERY start unverified.
export const roleField = z.enum(['USER', 'HELPER', 'SELLER', 'DELIVERY']).default('USER');

// 9876543210 / 919876543210 / +919876543210 -> +919876543210
export const normalizePhone = (raw) => {
  const s = String(raw).replace(/[\s\-()]/g, '');
  if (/^[6-9]\d{9}$/.test(s)) return `+91${s}`;
  if (/^91[6-9]\d{9}$/.test(s)) return `+${s}`;
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s;
  return null;
};

export const phoneField = z
  .string()
  .trim()
  .refine((v) => normalizePhone(v) !== null, 'Enter a valid mobile number')
  .transform((v) => normalizePhone(v));

export const registerSchema = z.object({
  body: z
    .object({
      name: nameField,
      email: emailField,
      phone: phoneField.optional(),
      password: passwordField,
      role: roleField,
    })
    .strict() // rejects unknown fields
    // The customer calls the partner with a tel: link, so a partner must have a number
    .superRefine((b, ctx) => {
      if (b.role === 'DELIVERY' && !b.phone) {
        ctx.addIssue({
          code: 'custom',
          path: ['phone'],
          message: 'Phone number is required for delivery partners',
        });
      }
    }),
});

export const loginSchema = z.object({
  body: z
    .object({
      email: emailField,
      password: z.string().min(1).max(72),
    })
    .strict(),
});