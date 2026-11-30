import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/auth-context';
import { roleHome } from '../../routes/rolehome';
import AuthLayout from '../../components/AuthLayout';
import OtpStep from '../../components/OtpStep';

const input = 'w-full rounded-xl border border-petal bg-blush/40 px-4 py-3 text-ink outline-none transition placeholder:text-ink-soft/60 focus:border-rosewood focus:bg-white focus:ring-4 focus:ring-petal';

export default function LoginPage() {
  const { user, login, sendLoginOtp, loginWithOtp } = useAuth();
  const location = useLocation();
  const [tab, setTab] = useState('password'); // 'password' | 'otp'
  const [otpStep, setOtpStep] = useState('phone'); // 'phone' | 'code'
  const [form, setForm] = useState({ email: '', password: '' });
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  if (user) {
    const from = location.state?.from?.pathname;
    return <Navigate to={from || roleHome(user.role)} replace />;
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const errText = (err) => err.details?.map((x) => x.message).join(', ') || err.message;

  const switchTab = (t) => {
    setTab(t);
    setOtpStep('phone');
    setError('');
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(form);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  };

  const submitPhone = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await sendLoginOtp({ phone });
      setOtpStep('code');
    } catch (err) {
      setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const tabClass = (t) =>
    `flex-1 rounded-lg py-2 text-sm font-semibold transition ${tab === t ? 'bg-white text-rosewood shadow' : 'text-ink-soft hover:text-rosewood'}`;

  return (
    <AuthLayout variant="user" title="Welcome back" subtitle="Log in to request or offer help.">
      <div className="mb-5 flex gap-1 rounded-xl bg-blush/60 p-1">
        <button type="button" onClick={() => switchTab('password')} className={tabClass('password')}>Password</button>
        <button type="button" onClick={() => switchTab('otp')} className={tabClass('otp')}>Mobile OTP</button>
      </div>

      {tab === 'password' && (
        <form onSubmit={submitPassword} className="space-y-5">
          <label className="block text-sm font-medium text-ink">Email
            <input className={`${input} mt-1.5`} type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set('email')} required />
          </label>
          <label className="block text-sm font-medium text-ink">Password
            <div className="relative mt-1.5">
              <input className={`${input} pr-16`} type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••••" value={form.password} onChange={set('password')} required />
              <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-4 text-sm font-semibold text-rosewood hover:text-rosewood-dark">{show ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-rosewood py-3 font-semibold text-white shadow-lg shadow-petal transition hover:bg-rosewood-dark disabled:opacity-60">
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {busy ? 'Logging in...' : 'Login'}
          </button>
        </form>
      )}

      {tab === 'otp' && otpStep === 'phone' && (
        <form onSubmit={submitPhone} className="space-y-5">
          <label className="block text-sm font-medium text-ink">Mobile number
            <input className={`${input} mt-1.5`} type="tel" autoComplete="tel" placeholder="9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} required />
            <span className="mt-1 block text-xs font-normal text-ink-soft">The number you used while registering.</span>
          </label>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-rosewood py-3 font-semibold text-white shadow-lg shadow-petal transition hover:bg-rosewood-dark disabled:opacity-60">
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {busy ? 'Sending OTP...' : 'Send OTP'}
          </button>
        </form>
      )}

      {tab === 'otp' && otpStep === 'code' && (
        <OtpStep
          phone={phone}
          notice="If this number is registered, we sent a 6-digit OTP to"
          onVerify={(otp) => loginWithOtp({ phone, otp })}
          onResend={() => sendLoginOtp({ phone })}
          onBack={() => setOtpStep('phone')}
          backLabel="Change number"
        />
      )}

      <p className="mt-6 text-center text-sm text-ink-soft">Account nahi hai? <Link to="/register" className="font-semibold text-rosewood hover:underline">Register</Link></p>
      <p className="mt-2 text-center text-xs text-ink-soft">Selling something? <Link to="/seller/login" className="font-semibold text-rosewood hover:underline">Seller login</Link></p>
    </AuthLayout>
  );
}