import { useState, useRef, useEffect } from "react";
import { Loader2, ArrowRight, Check, Mail, ArrowLeft } from "lucide-react";

const API_URL = (import.meta as any).env?.PUBLIC_API_URL ?? '';

interface LeadCaptureFormProps {
  courseName?: string;
  degreeType?: string;
  source?: string;
}

type Step = "form" | "otp" | "success";

export default function LeadCaptureForm({ courseName, degreeType, source = "course_page" }: LeadCaptureFormProps) {
  const [step, setStep] = useState<Step>("form");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    mobile: "",
    course: courseName || "",
    agree: false,
  });

  // OTP
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    if (resendTimer > 0) {
      const t = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [resendTimer]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, agree: e.target.checked }));
  };

  // Step 1 → Send OTP
  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.agree) {
      setError("Please agree to the terms.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/leads/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send OTP");
      setStep("otp");
      setResendTimer(60);
      setOtpDigits(["", "", "", "", "", ""]);
      setTimeout(() => otpRefs.current[0]?.focus(), 100);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  // OTP digit input handler
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...otpDigits];
    newDigits[index] = value.slice(-1);
    setOtpDigits(newDigits);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    const newDigits = [...otpDigits];
    for (let i = 0; i < pasted.length; i++) {
      newDigits[i] = pasted[i];
    }
    setOtpDigits(newDigits);
    const nextEmpty = newDigits.findIndex((d) => !d);
    otpRefs.current[nextEmpty === -1 ? 5 : nextEmpty]?.focus();
  };

  // Step 2 → Verify OTP & Submit Lead
  const handleVerifyAndSubmit = async () => {
    const code = otpDigits.join("");
    if (code.length !== 6) {
      setError("Please enter the complete 6-digit code.");
      return;
    }
    setLoading(true);
    setError(null);

    try {
      // Verify OTP
      const verifyRes = await fetch(`${API_URL}/leads/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email, code }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyData.error || "Invalid code");

      // Submit lead
      const submitRes = await fetch(`${API_URL}/leads`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          mobile: formData.mobile,
          course: formData.course,
          degreeType,
          source,
        }),
      });
      const submitData = await submitRes.json();
      if (!submitRes.ok) throw new Error(submitData.error || "Failed to submit");

      setStep("success");
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/leads/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formData.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to resend code");
      setResendTimer(60);
      setOtpDigits(["", "", "", "", "", ""]);
      otpRefs.current[0]?.focus();
    } catch (err: any) {
      setError(err.message || "Could not resend code.");
    } finally {
      setLoading(false);
    }
  };

  // ── Step 3: Thank You ──
  if (step === "success") {
    return (
      <div className="bg-white rounded-2xl p-8 text-center shadow-xl border border-gray-100 flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6 animate-bounce-slow">
          <Check className="w-10 h-10 text-green-600" />
        </div>
        <h3 className="text-2xl font-bold mb-2 text-gray-900">Thank You! 🎉</h3>
        <p className="text-gray-600 mb-2 max-w-[280px] mx-auto leading-relaxed text-sm">
          Your interest in <span className="font-semibold text-gray-900">{degreeType} - {courseName}</span> has been recorded.
        </p>
        <p className="text-gray-500 text-xs mb-8 max-w-[260px] mx-auto">
          Our admissions counselor will reach out to you within 24 hours. Keep an eye on your email and phone!
        </p>
        <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 px-4 py-2 rounded-full border border-green-200">
          <Mail className="w-3.5 h-3.5" />
          Confirmation sent to {formData.email}
        </div>
      </div>
    );
  }

  // ── Step 2: OTP Verification ──
  if (step === "otp") {
    return (
      <div className="bg-white rounded-2xl p-6 shadow-2xl relative overflow-hidden border border-gray-100">
        <div className="relative z-10">
          <button
            onClick={() => { setStep("form"); setError(null); }}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-700 mb-4 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to form
          </button>

          <div className="text-center mb-6">
            <div className="w-14 h-14 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Mail className="w-7 h-7 text-orange-600" />
            </div>
            <h3 className="text-gray-900 text-lg font-bold mb-1">Verify Your Email</h3>
            <p className="text-xs text-gray-500">
              We sent a 6-digit code to <span className="font-medium text-gray-700">{formData.email}</span>
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
              {error}
            </div>
          )}

          <div className="flex justify-center gap-2 mb-6" onPaste={handleOtpPaste}>
            {otpDigits.map((digit, i) => (
              <input
                key={i}
                ref={(el) => { otpRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleOtpChange(i, e.target.value)}
                onKeyDown={(e) => handleOtpKeyDown(i, e)}
                className="w-11 h-12 text-center text-lg font-bold border-2 border-gray-200 rounded-xl bg-gray-50 focus:border-orange-500 focus:bg-white focus:outline-none transition-all text-gray-900"
              />
            ))}
          </div>

          <button
            onClick={handleVerifyAndSubmit}
            disabled={loading || otpDigits.join("").length !== 6}
            className="w-full h-11 bg-[var(--color-primary-500)] hover:bg-[var(--color-primary-600)] text-white font-bold rounded-lg shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                Verify & Submit
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="text-center mt-4">
            {resendTimer > 0 ? (
              <p className="text-xs text-gray-400">Resend code in <span className="font-semibold text-gray-600">{resendTimer}s</span></p>
            ) : (
              <button
                onClick={handleResendOTP}
                disabled={loading}
                className="text-xs text-orange-600 hover:text-orange-700 font-medium transition-colors disabled:opacity-50"
              >
                Didn't receive the code? Resend
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Step 1: Form ──
  return (
    <div className="bg-white rounded-2xl p-6 shadow-2xl relative overflow-hidden border border-gray-100">
      <div className="relative z-10">
        <div className="text-center mb-6">
          <h3 className="text-gray-900 text-xl font-bold mb-1">
            Join <span className="text-orange-600">50+ Learners</span> Across India
          </h3>
          <div className="flex justify-center gap-4 text-xs text-gray-500 mt-2">
            <span className="flex items-center gap-1">
              <span className="w-1 h-1 bg-orange-500 rounded-full"></span> Easy financing options
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1 h-1 bg-orange-500 rounded-full"></span> Attractive scholarships
            </span>
          </div>
          <div className="mt-4 text-sm font-medium text-gray-700 border-b border-gray-100 pb-2">
            Take the Step Toward 360 Degree of Success
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleSendOTP} className="space-y-3">
          <div>
            <input
              type="text"
              name="fullName"
              placeholder="Enter your full name"
              value={formData.fullName}
              onChange={handleChange}
              required
              className="w-full h-10 px-3 rounded-lg bg-gray-50 border border-gray-200 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-sm transition-all"
            />
          </div>

          <div>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
              className="w-full h-10 px-3 rounded-lg bg-gray-50 border border-gray-200 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-sm transition-all"
            />
          </div>

          <div className="flex gap-2">
            <div className="w-20 shrink-0 bg-gray-50 rounded-lg flex items-center justify-center border border-gray-200 text-sm text-gray-600">
               🇮🇳 +91
            </div>
            <input
              type="tel"
              name="mobile"
              placeholder="Enter your mobile number"
              value={formData.mobile}
              onChange={handleChange}
              required
              pattern="[0-9]{10}"
              className="w-full h-10 px-3 rounded-lg bg-gray-50 border border-gray-200 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white text-sm transition-all"
            />
          </div>

          <div>
            <select
              name="course"
              value={formData.course}
              onChange={handleChange}
              className="w-full h-10 px-3 rounded-lg bg-gray-50 border border-gray-200 text-gray-900 focus:outline-none focus:ring-2 focus:ring-orange-500 focus:bg-white appearance-none text-sm transition-all"
            >
              <option value="" disabled>Select course*</option>
              <option value={courseName || "MBA"}>{courseName || "MBA"}</option>
            </select>
          </div>

          <div className="flex items-start gap-2 pt-1 px-1">
            <input
              type="checkbox"
              id="agree"
              checked={formData.agree}
              onChange={handleCheckboxChange}
              className="mt-1 w-4 h-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500 cursor-pointer"
            />
            <label htmlFor="agree" className="text-[10px] text-gray-500 leading-tight cursor-pointer">
              I authorize WMCH and its associates to contact me with updates & notifications via email, SMS, WhatsApp, and voice call. This consent will override any registration for DNC / NDNC.
            </label>
          </div>

          <button
            type="submit"
            disabled={loading || !formData.agree}
            className="w-full h-11 mt-2 bg-[var(--color-primary-500)] hover:bg-[var(--color-primary-600)] text-white font-bold rounded-lg shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              "Apply Now"
            )}
          </button>
        </form>
        
        <div className="bg-amber-100 text-amber-900 text-xs font-semibold py-3 px-4 rounded-b-2xl -mx-6 -mb-6 mt-6 flex justify-between items-center border-t border-amber-200">
          <div className="flex items-center gap-1.5">
             <span className="relative flex h-2 w-2">
               <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
               <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
             </span>
             Applications Closing Soon
          </div>
          <div className="flex items-center gap-1">
            <span className="font-bold">85%</span> Seats Filled
          </div>
        </div>
      </div>
    </div>
  );
}
