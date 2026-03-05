import { useState, useEffect } from "react";
import { Loader2, ArrowRight, AlertCircle, Eye, EyeOff, Smartphone, Mail, Shield } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Checkbox } from "../ui/checkbox";
import { toast } from "sonner";

const API_URL = (import.meta as any).env?.PUBLIC_API_URL ?? '';
const PORTAL_URL = (import.meta as any).env?.PUBLIC_PORTAL_URL ?? '';

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [otp, setOtp] = useState("");
  const [tempToken, setTempToken] = useState("");
  const [allowedMethods, setAllowedMethods] = useState<('APP' | 'EMAIL')[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<'APP' | 'EMAIL' | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (resendTimer > 0) {
      const timer = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendTimer]);

  useEffect(() => {
    const savedEmail = localStorage.getItem("wmch_login_email");
    const savedPassword = localStorage.getItem("wmch_login_password");
    if (savedEmail && savedPassword) {
      setEmail(savedEmail);
      setPassword(atob(savedPassword));
      setRememberMe(true);
    }
  }, []);

  const redirectToPortal = (url: string) => {
    setRedirecting(true);
    // Small delay so the transition renders before navigation
    setTimeout(() => { window.location.href = url; }, 100);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirect") || '/admin/dashboard';

      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.error || "Login failed. Please check your credentials.");
        setLoading(false);
        return;
      }

      toast.success("Login successful!");

      const { 
        authCode, 
        requiresTwoFactor, 
        tempToken: newTempToken, 
        allowedMethods: newAllowedMethods,
        mustChangePassword 
      } = result.data;

      // Handle forced password change before any 2FA logic
      if (mustChangePassword && newTempToken) {
        window.location.href = `/change-password?token=${newTempToken}`;
        return;
      }

      if (requiresTwoFactor) {
        setRequires2FA(true);
        setTempToken(newTempToken);
        setAllowedMethods(newAllowedMethods || []);
        
        // Auto-select if only one method is available
        if (newAllowedMethods?.length === 1) {
          setSelectedMethod(newAllowedMethods[0]);
        }
        
        setLoading(false);
        return;
      }

      // Check if 2FA setup is required
      const requires2faSetup = result.data.requires2faSetup;
      if (requires2faSetup) {
        // Store auth credentials in sessionStorage for the setup page
        sessionStorage.setItem('2fa_setup_token', result.data.accessToken);
        sessionStorage.setItem('2fa_setup_auth_code', authCode);
        sessionStorage.setItem('2fa_setup_remember', rememberMe ? '1' : '0');

        if (rememberMe) {
          localStorage.setItem("wmch_login_email", email);
          localStorage.setItem("wmch_login_password", btoa(password));
        }

        // Redirect to the 2FA setup page on landing
        window.location.href = '/setup-2fa';
        return;
      }

      // Redirect to portal callback with the auth code.
      // The auth code is one-time-use and expires in 30 seconds.
      if (rememberMe) {
        localStorage.setItem("wmch_login_email", email);
        localStorage.setItem("wmch_login_password", btoa(password));
      } else {
        localStorage.removeItem("wmch_login_email");
        localStorage.removeItem("wmch_login_password");
      }

      const callbackUrl = new URL(`${PORTAL_URL}/api/auth/callback`);
      callbackUrl.searchParams.set('code', authCode);
      if (rememberMe) callbackUrl.searchParams.set('remember', '1');

      redirectToPortal(callbackUrl.toString());
    } catch {
      toast.error("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/verify-2fa`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, tempToken, code: otp, method: selectedMethod }),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.error || "Verification code is invalid or expired.");
        setLoading(false);
        return;
      }

      toast.success("2FA Verification successful!");

      const { authCode } = result.data;

      if (rememberMe) {
        localStorage.setItem("wmch_login_email", email);
        localStorage.setItem("wmch_login_password", btoa(password));
      }

      const callbackUrl = new URL(`${PORTAL_URL}/api/auth/callback`);
      callbackUrl.searchParams.set('code', authCode);
      if (rememberMe) callbackUrl.searchParams.set('remember', '1');
      redirectToPortal(callbackUrl.toString());
    } catch {
      toast.error("Something went wrong verifying your code.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendTimer > 0) return;
    setError(null);
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/resend-2fa-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, tempToken }),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.error || "Failed to resend code.");
        setLoading(false);
        return;
      }

      toast.success("A new code has been sent to your email.");
      setResendTimer(60);
    } catch {
      toast.error("Something went wrong requesting a new code.");
    } finally {
      setLoading(false);
    }
  };

  if (redirecting) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-6">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="absolute inset-0 rounded-full border-[3px] border-emerald-100" />
          <div className="absolute inset-0 rounded-full border-t-[3px] border-r-[3px] border-emerald-500 animate-spin" />
          <Shield className="h-7 w-7 text-emerald-600" />
        </div>
        <div className="text-center space-y-2">
          <h3 className="text-xl font-bold text-slate-900 font-serif tracking-tight">
            Signing you in
          </h3>
          <p className="text-[15px] text-slate-500 font-medium">
            Setting up your portal...
          </p>
        </div>
        <div className="w-full max-w-[240px] h-1.5 bg-slate-100 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500 rounded-full animate-[shimmer_1.5s_ease-in-out_infinite]"
            style={{ width: '60%', animation: 'shimmer 1.5s ease-in-out infinite' }}
          />
        </div>
        <style>{`
          @keyframes shimmer {
            0% { width: 0%; opacity: 0.7; }
            50% { width: 70%; opacity: 1; }
            100% { width: 100%; opacity: 0.7; }
          }
        `}</style>
      </div>
    );
  }

  if (requires2FA) {
    if (!selectedMethod && allowedMethods.length > 1) {
      // User must choose a method
      return (
        <div className="space-y-6 mt-8">
          <div className="space-y-3 text-center mb-8">
            <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight leading-tight">Choose Verification Method</h3>
            <p className="text-[15px] text-slate-500 font-medium">You have multiple two-step verification methods<br />enabled.</p>
          </div>
          
          <div className="space-y-4">
            {allowedMethods.includes('APP') && (
              <button
                type="button"
                onClick={() => setSelectedMethod('APP')}
                className="w-full flex items-center gap-5 px-6 py-5 bg-white border border-slate-200 rounded-[2rem] hover:border-emerald-500 hover:shadow-[0_4px_14px_rgba(16,185,129,0.1)] transition-all group"
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                  <Smartphone className="w-6 h-6" />
                </div>
                <div className="text-left flex-1">
                  <h4 className="font-semibold text-slate-900 text-[15px] mb-0.5">Authenticator App</h4>
                  <p className="text-[14px] text-slate-500 pr-2">Use code from Google Authenticator, Authy, etc.</p>
                </div>
                <ArrowRight className="w-5 h-5 text-emerald-600 transition-transform group-hover:translate-x-1 shrink-0" />
              </button>
            )}
            {allowedMethods.includes('EMAIL') && (
              <button
                type="button"
                onClick={() => setSelectedMethod('EMAIL')}
                className="w-full flex items-center gap-5 px-6 py-5 bg-white border border-slate-200 rounded-[2rem] hover:border-emerald-500 hover:shadow-[0_4px_14px_rgba(16,185,129,0.1)] transition-all group"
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
            )}
          </div>
        </div>
      );
    }

    // OTP Form for the selected method
    return (
      <form onSubmit={handleVerify2FA} className="space-y-6 mt-8">
        <div className="space-y-3 text-center mb-8">
          <h3 className="text-[1.75rem] font-bold text-slate-900 font-serif tracking-tight leading-tight">Verification Code</h3>
          <p className="text-[15px] text-slate-500 font-medium">
            {selectedMethod === 'EMAIL' 
              ? "We've sent a 6-digit code to your email." 
              : "Enter the 6-digit code from your authenticator app."}
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="otp" className="text-slate-700 font-semibold">Verification Code</Label>
          <Input
            id="otp"
            type="text"
            placeholder="123456"
            maxLength={6}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
            required
            className="h-14 border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-emerald-500/20 transition-all bg-slate-50 text-center text-xl tracking-[0.5em] font-mono rounded-xl"
          />
        </div>

        {selectedMethod === 'EMAIL' && (
          <div className="flex justify-between items-center px-1">
            <span className="text-sm text-slate-500">Didn't receive the code?</span>
            <button
              type="button"
              onClick={handleResend}
              disabled={loading || resendTimer > 0}
              className={`text-sm font-semibold transition-colors ${
                resendTimer > 0 
                  ? 'text-slate-400 cursor-not-allowed' 
                  : 'text-emerald-600 hover:text-emerald-700'
              }`}
            >
              {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend Code'}
            </button>
          </div>
        )}

        <Button
          type="submit"
          className="w-full h-14 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[15px] shadow-[0_8px_16px_rgba(16,185,129,0.2)] active:scale-[0.98] transition-all"
          disabled={loading || otp.length !== 6}
        >
          {loading ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Verifying...
            </>
          ) : (
            <>
              Verify <ArrowRight className="ml-2 h-5 w-5" />
            </>
          )}
        </Button>
        
        {allowedMethods.length > 1 && (
          <button
            type="button"
            onClick={() => { setSelectedMethod(null); setOtp(""); setError(null); }}
            className="w-full text-[14px] font-medium text-slate-500 hover:text-slate-800 transition-colors mt-4 pb-2"
          >
            ← Use a different method
          </button>
        )}
      </form>
    );
  }

  return (
    <>
      <div className="text-center mb-6">
        <h2 className="text-[2.5rem] font-bold text-slate-900 font-serif tracking-tight">
          Sign In
        </h2>
        <p className="text-slate-500 mt-2 text-[15px] font-medium">
          Enter your credentials to access your account.
        </p>
      </div>

      <form onSubmit={handleLogin} className="space-y-6 mt-2">
      <div className="space-y-2">
        <Label htmlFor="email" className="text-slate-700 font-semibold">Email Address</Label>
        <Input
          id="email"
          type="email"
          placeholder="you@wadeh.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="h-14 border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-emerald-500/20 transition-all bg-slate-50 rounded-xl px-4"
        />
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <Label htmlFor="password" className="text-slate-700 font-semibold">Password</Label>
          <a href="/forgot-password" className="text-[13px] text-emerald-600 hover:text-emerald-700 font-medium transition-colors">
            Forgot password?
          </a>
        </div>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="h-14 bg-slate-50 border-slate-200 focus:bg-white focus:border-emerald-500 focus:ring-emerald-500/20 transition-all pr-12 rounded-xl px-4"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
            tabIndex={-1}
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center space-x-3 pt-1">
        <Checkbox 
            id="remember" 
            checked={rememberMe}
            onCheckedChange={(checked) => setRememberMe(checked as boolean)}
            className="border-slate-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600 rounded-md w-5 h-5 shadow-sm"
        />
        <label
          htmlFor="remember"
          className="text-sm font-medium leading-none text-slate-600 cursor-pointer select-none"
        >
          Remember me
        </label>
      </div>

      <Button
        type="submit"
        className="w-full h-14 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[15px] shadow-[0_8px_16px_rgba(16,185,129,0.2)] active:scale-[0.98] transition-all mt-2"
        disabled={loading}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            Sign In <ArrowRight className="ml-2 h-5 w-5" />
          </>
        )}
      </Button>
    </form>

      <div className="pt-6 text-center text-[15px] font-medium text-slate-500">
        Not part of Wadeh yet? <a href="/apply" className="text-emerald-600 font-semibold hover:text-emerald-700 transition-colors">Apply for Admission</a>
      </div>
    </>
  );
}
