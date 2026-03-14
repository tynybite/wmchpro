import { useState, useEffect } from "react";
import { Loader2, ArrowRight, AlertCircle, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

const API_URL = (import.meta as any).env?.PUBLIC_API_URL ?? '';
const PORTAL_URL = (import.meta as any).env?.PUBLIC_PORTAL_URL ?? '';

/**
 * 2FA Setup Island — Authenticator App setup only.
 * Email 2FA is auto-enabled on account creation as a backup.
 * This page forces users to also set up an authenticator app (mandatory).
 */
export default function SetupTwoFactor() {
  const [step, setStep] = useState<'LOADING' | 'APP_SETUP' | 'APP_VERIFY' | 'DONE'>('LOADING');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');

  // APP setup state
  const [secret, setSecret] = useState('');
  const [otpauth, setOtpauth] = useState('');

  // Auth state
  const [accessToken, setAccessToken] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    const token = sessionStorage.getItem('2fa_setup_token');
    const code = sessionStorage.getItem('2fa_setup_auth_code');
    const rem = sessionStorage.getItem('2fa_setup_remember') === '1';

    if (!token || !code) {
      window.location.href = '/login';
      return;
    }

    setAccessToken(token);
    setAuthCode(code);
    setRemember(rem);

    // Auto-start app setup
    initAppSetup(token);
  }, []);

  const initAppSetup = async (token: string) => {
    try {
      const res = await fetch(`${API_URL}/profile/security/setup-2fa`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ type: 'APP' }),
      });

      const result = await res.json();

      if (!res.ok || !result.success) {
        setError(result.error || 'Failed to initialize setup');
        setStep('APP_SETUP');
        return;
      }

      setSecret(result.data?.secret || '');
      setOtpauth(result.data?.otpauth || '');
      setStep('APP_SETUP');
    } catch {
      setError('An error occurred. Please try again.');
      setStep('APP_SETUP');
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/profile/security/verify-setup-2fa`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ code, type: 'APP' }),
      });

      const result = await res.json();

      if (!res.ok || !result.success) {
        setError(result.error || 'Verification failed');
        setLoading(false);
        return;
      }

      setStep('DONE');

      sessionStorage.removeItem('2fa_setup_token');
      sessionStorage.removeItem('2fa_setup_auth_code');
      sessionStorage.removeItem('2fa_setup_remember');

      setTimeout(() => {
        const callbackUrl = new URL(`${PORTAL_URL}/api/auth/callback`);
        callbackUrl.searchParams.set('code', authCode);
        if (remember) callbackUrl.searchParams.set('remember', '1');
        window.location.href = callbackUrl.toString();
      }, 1500);
    } catch {
      setError('Verification failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'LOADING') {
    return (
      <div className="text-center py-8">
        <Loader2 className="w-6 h-6 animate-spin mx-auto text-emerald-600" />
        <p className="text-sm text-slate-500 mt-2">Setting up...</p>
      </div>
    );
  }

  if (step === 'DONE') {
    return (
      <div className="space-y-6 mt-8 text-center">
        <div className="w-16 h-16 mx-auto bg-emerald-100 rounded-full flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8 text-emerald-600" />
        </div>
        <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight">
          All Set!
        </h3>
        <p className="text-[15px] text-slate-500 font-medium">
          Authenticator app is now active.<br />Redirecting to your dashboard...
        </p>
        <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-600" />
      </div>
    );
  }

  // ── APP SETUP: QR Code + Verify ──
  return (
    <form onSubmit={handleVerify} className="space-y-6 mt-6">
      <div className="space-y-3 text-center mb-4">
        <div className="w-14 h-14 mx-auto bg-amber-100 rounded-full flex items-center justify-center mb-4">
          <ShieldCheck className="w-7 h-7 text-amber-600" />
        </div>
        <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight leading-tight">
          Set Up Authenticator
        </h3>
        <p className="text-[15px] text-slate-500 font-medium">
          Scan the QR code with Google Authenticator, Authy, or similar app.
        </p>
        <p className="text-xs text-slate-400">
          Email OTP is already enabled as a backup method.
        </p>
      </div>

      {error && (
        <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {otpauth && (
        <>
          <div className="flex justify-center">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(otpauth)}`}
                alt="QR Code"
                className="w-[180px] h-[180px]"
              />
            </div>
          </div>

          <div className="text-center">
            <p className="text-xs text-slate-500 mb-1">Or enter this code manually:</p>
            <code className="inline-block font-mono text-sm tracking-wider text-slate-900 px-3 py-1.5 bg-slate-100 rounded-md border border-slate-200 select-all">
              {secret}
            </code>
          </div>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="otp" className="text-slate-700 font-semibold">Verification Code</Label>
        <Input
          id="otp"
          type="text"
          placeholder="123456"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          required
          className="h-14 border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-emerald-500/20 transition-all bg-slate-50 text-center text-xl tracking-[0.5em] font-mono rounded-xl"
        />
      </div>

      <Button
        type="submit"
        className="w-full h-14 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[15px] shadow-[0_8px_16px_rgba(16,185,129,0.2)] active:scale-[0.98] transition-all"
        disabled={loading || code.length !== 6}
      >
        {loading ? (
          <><Loader2 className="mr-2 h-5 w-5 animate-spin" />Verifying...</>
        ) : (
          <>Verify & Continue <ArrowRight className="ml-2 h-5 w-5" /></>
        )}
      </Button>
    </form>
  );
}
