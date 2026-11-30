import { api, setAccessToken } from './client';

const withToken = (data) => {
  setAccessToken(data.accessToken);
  return data;
};

export const registerApi = (body) =>
  api('/auth/register', { method: 'POST', body }).then(withToken);

export const loginApi = (body) =>
  api('/auth/login', { method: 'POST', body }).then(withToken);

export const logoutApi = () =>
  api('/auth/logout', { method: 'POST' }).finally(() => setAccessToken(null));

export const deleteAccountApi = (password) =>
  api('/auth/account', { method: 'DELETE', body: { password } })
    .finally(() => setAccessToken(null));

// ---------- Mobile OTP ----------

export const signupSendOtpApi = (body) =>
  api('/auth/signup/send-otp', { method: 'POST', body });

export const signupVerifyOtpApi = (body) =>
  api('/auth/signup/verify-otp', { method: 'POST', body }).then(withToken);

export const loginSendOtpApi = (body) =>
  api('/auth/login/send-otp', { method: 'POST', body });

export const loginVerifyOtpApi = (body) =>
  api('/auth/login/verify-otp', { method: 'POST', body }).then(withToken);