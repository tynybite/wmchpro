'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { ShieldCheck, Mail, Smartphone, Loader2, ArrowRight, AlertCircle, CheckCircle2, ArrowLeft, ShieldOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface SecurityData {
  appConfigured: boolean;
  emailConfigured: boolean;
}

export function SecurityManager({ initialData }: { initialData: SecurityData }) {
  const [data, setData] = useState<SecurityData>(initialData);
  const [setupStep, setSetupStep] = useState<'IDLE' | 'CHOOSE_METHOD' | 'APP_SETUP' | 'EMAIL_SETUP'>('IDLE');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // App Setup State
  const [secret, setSecret] = useState('');
  const [otpauth, setOtpauth] = useState('');
  const [code, setCode] = useState('');

  const handleStartSetup = () => {
    setSetupStep('CHOOSE_METHOD');
    setError(null);
  };

  const initSetup = async (type: 'APP' | 'EMAIL') => {
    setLoading(true);
    setError(null);
    try {
      const res = await clientApi.post<{ secret?: string, otpauth?: string }>('/profile/security/setup-2fa', { type });
      if (res.success) {
        if (type === 'APP' && res.data) {
          setSecret(res.data.secret || '');
          setOtpauth(res.data.otpauth || '');
          setSetupStep('APP_SETUP');
        } else {
          setSetupStep('EMAIL_SETUP');
        }
      } else {
        setError(res.error || 'Failed to initialize setup');
      }
    } catch (err) {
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
      const res = await clientApi.post('/profile/security/verify-setup-2fa', { code, type: setupStep === 'APP_SETUP' ? 'APP' : 'EMAIL' });
      if (res.success) {
        setData(prev => ({
          ...prev,
          ...(setupStep === 'APP_SETUP' ? { appConfigured: true } : { emailConfigured: true })
        }));
        setSetupStep('IDLE');
        setCode('');
        
        // Refresh the JWT so middleware sees updated 2FA flags
        try {
          await fetch('/api/auth/refresh', { method: 'POST' });
        } catch {
          // Best effort — page reload below will also trigger refresh
        }

        // Hard reload to let middleware route to the correct dashboard
        window.location.reload();
      } else {
        setError(res.error || 'Verification failed. Incorrect code.');
      }
    } catch (err) {
      setError('An error occurred while verifying');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    if (!confirm('Are you sure you want to disable ALL Two-Step Verification methods?')) return;
    setLoading(true);
    try {
      const res = await clientApi.post('/profile/security/setup-2fa', { type: 'NONE' });
      if (res.success) {
        setData({ appConfigured: false, emailConfigured: false });
        setSetupStep('IDLE');
      }
    } finally {
      setLoading(false);
    }
  };



  // ── Error banner (matches login) ──
  const ErrorBanner = () => error ? (
    <div className="p-3 text-sm text-error bg-error/10 border border-error/20 rounded-md flex items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{error}</span>
    </div>
  ) : null;

  // ── Choose Method ──
  if (setupStep === 'CHOOSE_METHOD') {
    return (
      <div className="space-y-5">
        <ErrorBanner />

        <div className="space-y-2 text-center">
          <h3 className="text-lg font-semibold text-foreground">Choose Method</h3>
          <p className="text-sm text-muted">Select how you&apos;d like to verify your identity.</p>
        </div>

        <div className="space-y-3">
          {!data.appConfigured && (
            <button
              onClick={() => initSetup('APP')}
              disabled={loading}
              className="w-full flex items-center gap-4 p-4 bg-surface-2 border border-border rounded-xl hover:border-primary-500 hover:bg-primary-50 transition-all group disabled:opacity-50 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 group-hover:border-primary-200 transition-colors">
                <Smartphone className="w-5 h-5 text-primary-600" />
              </div>
              <div className="text-left">
                <h4 className="font-semibold text-foreground text-sm">Authenticator App</h4>
                <p className="text-xs text-muted">Google Authenticator, Authy, etc.</p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted ml-auto group-hover:text-primary-600 transition-colors" />
            </button>
          )}

          {!data.emailConfigured && (
            <button
              onClick={() => initSetup('EMAIL')}
              disabled={loading}
              className="w-full flex items-center gap-4 p-4 bg-surface-2 border border-border rounded-xl hover:border-primary-500 hover:bg-primary-50 transition-all group disabled:opacity-50 cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0 group-hover:border-primary-200 transition-colors">
                <Mail className="w-5 h-5 text-primary-600" />
              </div>
              <div className="text-left">
                <h4 className="font-semibold text-foreground text-sm">Email Verification</h4>
                <p className="text-xs text-muted">6-digit code sent to your email.</p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted ml-auto group-hover:text-primary-600 transition-colors" />
            </button>
          )}

          {data.appConfigured && data.emailConfigured && (
            <div className="text-center p-4 bg-surface-2 border border-border rounded-xl">
              <p className="text-sm text-muted">No more methods to add.</p>
            </div>
          )}
        </div>

        <button
          onClick={() => setSetupStep('IDLE')}
          className="w-full text-sm text-muted hover:text-foreground transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Cancel
        </button>
      </div>
    );
  }

  // ── Authenticator App Setup ──
  if (setupStep === 'APP_SETUP') {
    return (
      <form onSubmit={handleVerify} className="space-y-5">
        <ErrorBanner />

        <div className="space-y-2 text-center">
          <h3 className="text-lg font-semibold text-foreground">Set Up Authenticator</h3>
          <p className="text-sm text-muted">Scan the QR code with your authenticator app.</p>
        </div>

        <div className="flex justify-center">
          <div className="bg-white p-3 rounded-xl border border-border bg-surface-2 shadow-sm">
            <QRCodeSVG value={otpauth} size={180} />
          </div>
        </div>

        <div className="text-center">
          <p className="text-xs text-muted mb-1">Or enter this code manually:</p>
          <code className="inline-block font-mono text-sm tracking-wider text-foreground px-3 py-1.5 bg-surface rounded-md border border-border select-all">
            {secret}
          </code>
        </div>

        <div className="border-t border-border pt-4 space-y-3">
          <p className="text-sm text-muted text-center">Enter the 6-digit code to verify:</p>
          <input
            type="text"
            required
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className="w-full h-12 px-4 bg-surface-2 border border-border rounded-lg font-mono text-lg tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:bg-surface transition-colors"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSetupStep('CHOOSE_METHOD')}
            className="flex-1 h-12 bg-surface border border-border text-foreground font-medium rounded-lg hover:bg-surface-2 transition-colors text-sm cursor-pointer"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="flex-1 h-12 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg shadow-sm active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100 text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Verify <ArrowRight className="w-4 h-4" /></>}
          </button>
        </div>
      </form>
    );
  }

  // ── Email Setup (stub for now) ──
  if (setupStep === 'EMAIL_SETUP') {
    return (
      <form onSubmit={handleVerify} className="space-y-5">
        <ErrorBanner />

        <div className="space-y-2 text-center">
          <h3 className="text-lg font-semibold text-foreground">Email Verification</h3>
          <p className="text-sm text-muted">
            We&apos;ve sent a 6-digit code to your email address.
          </p>
        </div>

        <input
          type="text"
          required
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="123456"
          className="w-full h-12 px-4 bg-surface-2 border border-border rounded-lg font-mono text-lg tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 focus:bg-surface transition-colors"
        />

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSetupStep('CHOOSE_METHOD')}
            className="flex-1 h-12 bg-surface text-foreground border border-border font-medium rounded-lg hover:bg-surface-2 transition-colors text-sm cursor-pointer"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="flex-1 h-12 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg shadow-sm active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100 text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Verify <ArrowRight className="w-4 h-4" /></>}
          </button>
        </div>
      </form>
    );
  }

  // ── Active / Verified ──
  if (data.appConfigured || data.emailConfigured) {
    return (
      <div className="space-y-5">
        <div className="p-4 bg-success/10 border border-success/20 rounded-xl">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-surface flex border border-success/20 items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-success" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5 mb-2">
                2FA is Active
                <span className="inline-block w-2 h-2 rounded-full bg-success" />
              </h3>

              <div className="space-y-2 mt-1">
                {data.appConfigured && (
                  <div className="flex items-center gap-2 text-xs text-foreground bg-surface border border-border px-2.5 py-1.5 rounded-md w-fit">
                    <Smartphone className="w-3.5 h-3.5 text-muted" /> Authenticator App Enabled
                  </div>
                )}
                {data.emailConfigured && (
                  <div className="flex items-center gap-2 text-xs text-foreground bg-surface border border-border px-2.5 py-1.5 rounded-md w-fit">
                    <Mail className="w-3.5 h-3.5 text-muted" /> Email Verification Enabled
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {(!data.appConfigured || !data.emailConfigured) && (
          <button
            onClick={handleStartSetup}
            className="w-full h-12 bg-surface text-foreground border border-border hover:bg-surface-2 font-medium rounded-lg transition-all text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            Add Another Method
          </button>
        )}

        <button
          onClick={handleDisable}
          disabled={loading}
          className="w-full h-12 bg-surface text-foreground font-medium rounded-lg hover:bg-error/10 hover:text-error hover:border-error/20 border border-border transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <ShieldOff className="w-4 h-4" />
              Disable All Methods
            </>
          )}
        </button>

      </div>
    );
  }

  // ── Not Configured ──
  return (
    <div className="space-y-5">
      <div className="p-4 bg-warning/10 border border-warning/20 rounded-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-surface border border-warning/20 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-warning" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-sm">Not Configured</h3>
            <p className="text-xs text-muted">
              Your account is less secure without 2FA.
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={handleStartSetup}
        className="w-full h-12 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg shadow-sm active:scale-[0.98] transition-all text-sm flex items-center justify-center gap-2 cursor-pointer"
      >
        Set Up Now <ArrowRight className="w-4 h-4" />
      </button>

    </div>
  );
}
