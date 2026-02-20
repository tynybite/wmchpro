import { useState } from "react";
import { Loader2, ArrowRight, Check } from "lucide-react";

const API_URL = (import.meta as any).env?.PUBLIC_API_URL || 'http://localhost:3000';

interface LeadCaptureFormProps {
  courseName?: string;
  degreeType?: string;
}

export default function LeadCaptureForm({ courseName, degreeType }: LeadCaptureFormProps) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    mobile: "",
    course: courseName || "",
    agree: false,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, agree: e.target.checked }));
  };

  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.agree) {
      alert("Please agree to the terms.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${API_URL}/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: formData.fullName,
          email: formData.email,
          mobile: formData.mobile,
          course: formData.course,
          degreeType: degreeType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to submit form");
      }

      setSuccess(true);
      console.log("Form submitted:", data);
    } catch (err: any) {
      console.error("Submission error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-white rounded-2xl p-8 text-center shadow-xl border border-gray-100 flex flex-col items-center justify-center min-h-[400px]">
        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
          <Check className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-2xl font-bold mb-3 text-gray-900">Application Received!</h3>
        <p className="text-gray-600 mb-8 max-w-[250px] mx-auto leading-relaxed">
          Thank you for your interest in <span className="font-medium text-gray-900">{degreeType} - {courseName}</span>. Our admissions team will contact you shortly.
        </p>
        <button
          onClick={() => setSuccess(false)}
          className="px-6 py-2.5 bg-gray-50 hover:bg-gray-100 text-gray-700 rounded-lg text-sm font-medium transition-all border border-gray-200"
        >
          Submit another response
        </button>
      </div>
    );
  }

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

        <form onSubmit={handleSubmit} className="space-y-3">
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
              {/* Add more options if dynamic */}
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
