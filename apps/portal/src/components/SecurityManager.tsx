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
    <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md flex items-center gap-2">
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
          <h3 className="text-lg font-semibold text-gray-900">Choose Method</h3>
          <p className="text-sm text-gray-500">Select how you&apos;d like to verify your identity.</p>
        </div>

        <div className="space-y-3">
          {!data.appConfigured && (
            <button
              onClick={() => initSetup('APP')}
              disabled={loading}
              className="w-full flex items-center gap-4 p-4 bg-gray-50 border border-gray-200 rounded-xl hover:border-emerald-400 hover:bg-emerald-50/50 transition-all group disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0 group-hover:bg-emerald-200 transition-colors">
                <Smartphone className="w-5 h-5 text-emerald-700" />
              </div>
              <div className="text-left">
                <h4 className="font-semibold text-gray-900 text-sm">Authenticator App</h4>
                <p className="text-xs text-gray-500">Google Authenticator, Authy, etc.</p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 ml-auto group-hover:text-emerald-600 transition-colors" />
            </button>
          )}

          {!data.emailConfigured && (
            <button
              onClick={() => initSetup('EMAIL')}
              disabled={loading}
              className="w-full flex items-center gap-4 p-4 bg-gray-50 border border-gray-200 rounded-xl hover:border-emerald-400 hover:bg-emerald-50/50 transition-all group disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0 group-hover:bg-emerald-200 transition-colors">
                <Mail className="w-5 h-5 text-emerald-700" />
              </div>
              <div className="text-left">
                <h4 className="font-semibold text-gray-900 text-sm">Email Verification</h4>
                <p className="text-xs text-gray-500">6-digit code sent to your email.</p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 ml-auto group-hover:text-emerald-600 transition-colors" />
            </button>
          )}

          {data.appConfigured && data.emailConfigured && (
            <div className="text-center p-4 bg-gray-50 border border-gray-200 rounded-xl">
              <p className="text-sm text-gray-500">No more methods to add.</p>
            </div>
          )}
        </div>

        <button
          onClick={() => setSetupStep('IDLE')}
          className="w-full text-sm text-gray-500 hover:text-gray-700 transition-colors flex items-center justify-center gap-1.5"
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
          <h3 className="text-lg font-semibold text-gray-900">Set Up Authenticator</h3>
          <p className="text-sm text-gray-500">Scan the QR code with your authenticator app.</p>
        </div>

        <div className="flex justify-center">
          <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-sm">
            <QRCodeSVG value={otpauth} size={180} />
          </div>
        </div>

        <div className="text-center">
          <p className="text-xs text-gray-500 mb-1">Or enter this code manually:</p>
          <code className="inline-block font-mono text-sm tracking-wider text-gray-900 px-3 py-1.5 bg-gray-100 rounded-md border border-gray-200 select-all">
            {secret}
          </code>
        </div>

        <div className="border-t border-gray-200 pt-4 space-y-3">
          <p className="text-sm text-gray-500 text-center">Enter the 6-digit code to verify:</p>
          <input
            type="text"
            required
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-lg font-mono text-lg tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSetupStep('CHOOSE_METHOD')}
            className="flex-1 h-12 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors text-sm"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100 text-sm flex items-center justify-center gap-2"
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
          <h3 className="text-lg font-semibold text-gray-900">Email Verification</h3>
          <p className="text-sm text-gray-500">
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
          className="w-full h-12 px-4 bg-gray-50 border border-gray-200 rounded-lg font-mono text-lg tracking-widest text-center focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-colors"
        />

        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setSetupStep('CHOOSE_METHOD')}
            className="flex-1 h-12 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-gray-200 transition-colors text-sm"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:active:scale-100 text-sm flex items-center justify-center gap-2"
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-gray-900 text-sm flex items-center gap-1.5 mb-2">
                2FA is Active
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
              </h3>

              <div className="space-y-2 mt-1">
                {data.appConfigured && (
                  <div className="flex items-center gap-2 text-xs text-gray-700 bg-emerald-100/50 px-2 py-1.5 rounded-md w-fit">
                    <Smartphone className="w-3.5 h-3.5" /> Authenticator App Enabled
                  </div>
                )}
                {data.emailConfigured && (
                  <div className="flex items-center gap-2 text-xs text-gray-700 bg-emerald-100/50 px-2 py-1.5 rounded-md w-fit">
                    <Mail className="w-3.5 h-3.5" /> Email Verification Enabled
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {(!data.appConfigured || !data.emailConfigured) && (
          <button
            onClick={handleStartSetup}
            className="w-full h-12 bg-white text-emerald-700 border border-emerald-200 hover:bg-emerald-50 font-medium rounded-lg transition-all text-sm flex items-center justify-center gap-2"
          >
            Add Another Method
          </button>
        )}

        <button
          onClick={handleDisable}
          disabled={loading}
          className="w-full h-12 bg-gray-100 text-gray-700 font-medium rounded-lg hover:bg-red-50 hover:text-red-600 hover:border-red-200 border border-gray-200 transition-all text-sm flex items-center justify-center gap-2 disabled:opacity-50"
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
      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-amber-700" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900 text-sm">Not Configured</h3>
            <p className="text-xs text-gray-500">
              Your account is less secure without 2FA.
            </p>
          </div>
        </div>
      </div>

      <button
        onClick={handleStartSetup}
        className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all text-sm flex items-center justify-center gap-2"
      >
        Set Up Now <ArrowRight className="w-4 h-4" />
      </button>

    </div>
  );
}
