import { z } from 'zod';
import {
  nameField,
  emailField,
  phoneField,
  passwordField,
  roleField,
} from './auth.validator.js';

// Signup OTP ke liye phone required hai
export const signupSendOtpSchema = z.object({
  body: z
    .object({
      name: nameField,
      email: emailField,
      phone: phoneField,
      password: passwordField,
      role: roleField,
    })
    .strict(),
});

export const loginSendOtpSchema = z.object({
  body: z.object({ phone: phoneField }).strict(),
});

export const verifyOtpSchema = z.object({
  body: z
    .object({
      phone: phoneField,
      otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
    })
    .strict(),
});