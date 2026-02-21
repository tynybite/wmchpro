import { useState } from "react";
import { Loader2, ArrowRight, AlertCircle, Eye, EyeOff } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Checkbox } from "../ui/checkbox";

const API_URL = (import.meta as any).env?.PUBLIC_API_URL || 'http://localhost:3000';
const PORTAL_URL = (import.meta as any).env?.PUBLIC_PORTAL_URL || 'http://localhost:3001';

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const params = new URLSearchParams(window.location.search);
      const redirectTo = params.get("redirect") || '/admin';

      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error || "Login failed");
        setLoading(false);
        return;
      }

      const { authCode } = result.data;

      // SECURITY: Use a form POST to send the auth code to the portal callback.
      // The auth code is short-lived (30s) and one-time-use.
      // Tokens are NEVER passed in URL query parameters.
      const form = document.createElement('form');
      form.method = 'POST';
      form.action = `${PORTAL_URL}/api/auth/callback`;

      const codeInput = document.createElement('input');
      codeInput.type = 'hidden';
      codeInput.name = 'code';
      codeInput.value = authCode;
      form.appendChild(codeInput);

      const redirectInput = document.createElement('input');
      redirectInput.type = 'hidden';
      redirectInput.name = 'redirect';
      redirectInput.value = redirectTo;
      form.appendChild(redirectInput);

      if (rememberMe) {
        const rememberInput = document.createElement('input');
        rememberInput.type = 'hidden';
        rememberInput.name = 'remember';
        rememberInput.value = '1';
        form.appendChild(rememberInput);
      }

      document.body.appendChild(form);
      form.submit();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleLogin} className="space-y-6 mt-8">
      {error && (
        <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="email">Email Address</Label>
        <Input
          id="email"
          type="email"
          placeholder="you@wadeh.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="h-12 border-gray-200 focus:bg-white transition-colors bg-gray-50"
        />
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <Label htmlFor="password">Password</Label>
          <a href="/forgot-password" className="text-sm text-emerald-600 hover:text-emerald-700">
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
            className="h-12 bg-gray-50 border-gray-200 focus:bg-white transition-colors pr-11"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
            tabIndex={-1}
          >
            {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
          </button>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <Checkbox 
            id="remember" 
            checked={rememberMe}
            onCheckedChange={(checked) => setRememberMe(checked as boolean)}
            className="border-gray-300 data-[state=checked]:bg-emerald-600 data-[state=checked]:border-emerald-600"
        />
        <label
          htmlFor="remember"
          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-gray-600"
        >
          Remember me
        </label>
      </div>

      <Button
        type="submit"
        className="w-full h-12 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-base shadow-lg shadow-emerald-600/20 active:scale-[0.98] transition-all"
        disabled={loading}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Processing...
          </>
        ) : (
          <>
            Sign In <ArrowRight className="ml-2 h-4 w-4" />
          </>
        )}
      </Button>
    </form>
  );
}
