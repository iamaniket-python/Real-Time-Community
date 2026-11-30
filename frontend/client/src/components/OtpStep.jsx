import { useEffect, useState } from 'react';

const input = 'w-full rounded-xl border border-petal bg-blush/40 px-4 py-3 text-center text-2xl font-semibold tracking-[0.5em] text-ink outline-none transition placeholder:text-ink-soft/40 focus:border-rosewood focus:bg-white focus:ring-4 focus:ring-petal';
const RESEND_SECONDS = 60;

const errMsg = (err) => err.details?.map((x) => x.message).join(', ') || err.message;

export default function OtpStep({ phone, notice, onVerify, onResend, onBack, backLabel = 'Change number' }) {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const submit = async (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await onVerify(otp); // success par parent redirect kar deta hai
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  };

  const resend = async () => {
    setError('');
    setInfo('');
    setResending(true);
    try {
      await onResend();
      setOtp('');
      setCooldown(RESEND_SECONDS);
      setInfo('New OTP sent');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-sm text-ink-soft">
        {notice || 'We sent a 6-digit OTP to'} <span className="font-semibold text-ink">{phone}</span>
      </p>
      <label className="block text-sm font-medium text-ink">Enter OTP
        <input
          className={`${input} mt-1.5`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="••••••"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
          autoFocus
        />
      </label>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {info && <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{info}</p>}
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-rosewood py-3 font-semibold text-white shadow-lg shadow-petal transition hover:bg-rosewood-dark disabled:opacity-60">
        {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {busy ? 'Verifying...' : 'Verify OTP'}
      </button>
      <div className="flex items-center justify-between text-sm">
        <button type="button" onClick={onBack} className="font-semibold text-ink-soft hover:text-rosewood">{backLabel}</button>
        {cooldown > 0 ? (
          <span className="text-ink-soft">Resend in {cooldown}s</span>
        ) : (
          <button type="button" onClick={resend} disabled={resending} className="font-semibold text-rosewood hover:underline disabled:opacity-60">
            {resending ? 'Sending...' : 'Resend OTP'}
          </button>
        )}
      </div>
    </form>
  );
}