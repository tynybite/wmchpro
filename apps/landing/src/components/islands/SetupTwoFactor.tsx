import { useState, useEffect } from "react";
import { Loader2, ArrowRight, AlertCircle, Smartphone, Mail, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

const API_URL = (import.meta as any).env?.PUBLIC_API_URL ?? '';
const PORTAL_URL = (import.meta as any).env?.PUBLIC_PORTAL_URL ?? '';

/**
 * 2FA Setup Island — shown on the landing page when user logs in
 * without any 2FA configured. Receives accessToken + authCode from LoginForm
 * via URL params, uses them to set up 2FA, then redirects to portal.
 * 
 * This page is NOT accessible directly — requires valid auth params.
 */
export default function SetupTwoFactor() {
  const [step, setStep] = useState<'LOADING' | 'CHOOSE' | 'APP_QR' | 'EMAIL_VERIFY' | 'DONE'>('LOADING');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');

  // APP setup state
  const [secret, setSecret] = useState('');
  const [otpauth, setOtpauth] = useState('');

  // Auth state (received from login, stored in sessionStorage for security)
  const [accessToken, setAccessToken] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [remember, setRemember] = useState(false);

  useEffect(() => {
    // Read auth params from sessionStorage (set by LoginForm)
    const token = sessionStorage.getItem('2fa_setup_token');
    const code = sessionStorage.getItem('2fa_setup_auth_code');
    const rem = sessionStorage.getItem('2fa_setup_remember') === '1';

    if (!token || !code) {
      // Not authenticated — redirect to login
      window.location.href = '/login';
      return;
    }

    setAccessToken(token);
    setAuthCode(code);
    setRemember(rem);
    setStep('CHOOSE');
  }, []);

  const apiCall = async (path: string, body: object) => {
    const res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  const initSetup = async (type: 'APP' | 'EMAIL') => {
    setLoading(true);
    setError(null);

    try {
      const result = await apiCall('/profile/security/setup-2fa', { type });

      if (!result.success) {
        setError(result.error || 'Failed to initialize setup');
        setLoading(false);
        return;
      }

      if (type === 'APP' && result.data) {
        setSecret(result.data.secret || '');
        setOtpauth(result.data.otpauth || '');
        setStep('APP_QR');
      } else {
        setStep('EMAIL_VERIFY');
      }
    } catch {
      setError('An error occurred during setup');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const type = step === 'APP_QR' ? 'APP' : 'EMAIL';
      const result = await apiCall('/profile/security/verify-setup-2fa', { code, type });

      if (!result.success) {
        setError(result.error || 'Verification failed');
        setLoading(false);
        return;
      }

      setStep('DONE');

      // Clean up sessionStorage
      sessionStorage.removeItem('2fa_setup_token');
      sessionStorage.removeItem('2fa_setup_auth_code');
      sessionStorage.removeItem('2fa_setup_remember');

      // Redirect to portal with the auth code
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
        <p className="text-sm text-slate-500 mt-2">Verifying access...</p>
      </div>
    );
  }

  // ── SUCCESS ──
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
          Two-step verification is now active.<br />Redirecting to your dashboard...
        </p>
        <Loader2 className="w-5 h-5 animate-spin mx-auto text-emerald-600" />
      </div>
    );
  }

  // ── CHOOSE METHOD ──
  if (step === 'CHOOSE') {
    return (
      <div className="space-y-6 mt-8">
        <div className="space-y-3 text-center mb-6">
          <div className="w-14 h-14 mx-auto bg-amber-100 rounded-full flex items-center justify-center mb-4">
            <ShieldCheck className="w-7 h-7 text-amber-600" />
          </div>
          <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight leading-tight">
            Secure Your Account
          </h3>
          <p className="text-[15px] text-slate-500 font-medium">
            Two-step verification is required.<br />Choose your preferred method.
          </p>
        </div>

        {error && (
          <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-4">
          <button
            type="button"
            onClick={() => initSetup('APP')}
            disabled={loading}
            className="w-full flex items-center gap-5 px-6 py-5 bg-white border border-slate-200 rounded-[2rem] hover:border-emerald-500 hover:shadow-[0_4px_14px_rgba(16,185,129,0.1)] transition-all group disabled:opacity-50"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <Smartphone className="w-6 h-6" />
            </div>
            <div className="text-left flex-1">
              <h4 className="font-semibold text-slate-900 text-[15px] mb-0.5">Authenticator App</h4>
              <p className="text-[14px] text-slate-500 pr-2">Google Authenticator, Authy, etc.</p>
            </div>
            <ArrowRight className="w-5 h-5 text-emerald-600 transition-transform group-hover:translate-x-1 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => initSetup('EMAIL')}
            disabled={loading}
            className="w-full flex items-center gap-5 px-6 py-5 bg-white border border-slate-200 rounded-[2rem] hover:border-emerald-500 hover:shadow-[0_4px_14px_rgba(16,185,129,0.1)] transition-all group disabled:opacity-50"
          >
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
              <Mail className="w-6 h-6" />
            </div>
            <div className="text-left flex-1">
              <h4 className="font-semibold text-slate-900 text-[15px] mb-0.5">Email Verification</h4>
              <p className="text-[14px] text-slate-500 pr-2">Get a 6-digit code sent to your email.</p>
            </div>
            <ArrowRight className="w-5 h-5 text-emerald-600 transition-transform group-hover:translate-x-1 shrink-0" />
          </button>
        </div>

        {loading && (
          <div className="flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
          </div>
        )}
      </div>
    );
  }

  // ── APP QR CODE + VERIFY ──
  if (step === 'APP_QR') {
    return (
      <form onSubmit={handleVerify} className="space-y-6 mt-8">
        {error && (
          <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-3 text-center mb-4">
          <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight leading-tight">
            Scan QR Code
          </h3>
          <p className="text-[15px] text-slate-500 font-medium">
            Scan with Google Authenticator, Authy, or similar.
          </p>
        </div>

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

        <button
          type="button"
          onClick={() => { setStep('CHOOSE'); setCode(''); setError(null); }}
          className="w-full text-[14px] font-medium text-slate-500 hover:text-slate-800 transition-colors mt-2"
        >
          ← Choose a different method
        </button>
      </form>
    );
  }

  // ── EMAIL VERIFY ──
  if (step === 'EMAIL_VERIFY') {
    return (
      <form onSubmit={handleVerify} className="space-y-6 mt-8">
        {error && (
          <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="space-y-3 text-center mb-8">
          <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight leading-tight">Email Verification</h3>
          <p className="text-[15px] text-slate-500 font-medium">
            We&apos;ve sent a 6-digit code to your email.
          </p>
        </div>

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

        <button
          type="button"
          onClick={() => { setStep('CHOOSE'); setCode(''); setError(null); }}
          className="w-full text-[14px] font-medium text-slate-500 hover:text-slate-800 transition-colors mt-2"
        >
          ← Choose a different method
        </button>
      </form>
    );
  }

  return null;
}
