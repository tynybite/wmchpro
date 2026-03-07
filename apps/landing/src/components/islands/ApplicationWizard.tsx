'use client';
import { useState, useCallback, useEffect, useRef } from 'react';

// ── Config ──
const STEPS = ['Personal Info', 'Education & Program', 'Documents', 'Review', 'Payment'];
const RAZORPAY_KEY = (import.meta as any).env?.PUBLIC_RAZORPAY_KEY_ID || '';
const API_URL = (import.meta as any).env?.PUBLIC_API_URL ?? '';


declare global {
  interface Window { Razorpay: any; }
}

// ── Types ──
interface FormData {
  fullName: string; email: string; phone: string; dob: string; gender: string;
  fatherName: string; address: string; city: string; state: string; pincode: string;
  qualification: string; board: string; passingYear: string; percentage: string;
  program: string; session: string;
  agreeTerms: boolean;
}

const initial: FormData = {
  fullName: '', email: '', phone: '', dob: '', gender: '',
  fatherName: '', address: '', city: '', state: '', pincode: '',
  qualification: '', board: '', passingYear: '', percentage: '',
  program: '', session: '',
  agreeTerms: false,
};

const FILE_FIELDS = {
  marksheet: '10th / 12th Marksheet',
  aadhar: 'Aadhar Card',
  photo: 'Passport Size Photo',
  signature: 'Signature',
} as const;

type FileKey = keyof typeof FILE_FIELDS;
type UploadStatus = 'idle' | 'uploading' | 'uploaded' | 'failed';

function generateAppId() {
  // Use crypto.randomUUID if available (modern browsers)
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  
  // Fallback for older browsers (or if crypto is not available)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

// convertToBase64 removed — files now uploaded as multipart FormData to server

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const COMPRESS_MAX_DIM = 1600; // max width/height after resize
const COMPRESS_QUALITY = 0.7;  // 70% quality — good balance of size vs clarity

/**
 * Compress an image client-side using Canvas.
 * Resizes to max 1600px on longest side, outputs as WebP (or JPEG fallback).
 * Returns a new File object that is much smaller.
 */
async function compressImage(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);

      let { width, height } = img;
      // Only downscale, never upscale
      if (width > COMPRESS_MAX_DIM || height > COMPRESS_MAX_DIM) {
        const ratio = Math.min(COMPRESS_MAX_DIM / width, COMPRESS_MAX_DIM / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(file); return; }
      ctx.drawImage(img, 0, 0, width, height);

      // Try WebP first (best compression), fall back to JPEG
      const outputType = 'image/webp';
      canvas.toBlob((blob) => {
        if (!blob) { resolve(file); return; }
        // If the compressed version is somehow larger, use original
        if (blob.size >= file.size) { resolve(file); return; }
        const ext = outputType === 'image/webp' ? 'webp' : 'jpg';
        const name = file.name.replace(/\.[^.]+$/, `.${ext}`);
        resolve(new File([blob], name, { type: outputType }));
      }, outputType, COMPRESS_QUALITY);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')); };
    img.src = url;
  });
}

// ── Component ──
export function ApplicationWizard() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormData>(initial);
  const [files, setFiles] = useState<Record<FileKey, File | null>>({
    marksheet: null, aadhar: null, photo: null, signature: null,
  });
  const [uploadStatus, setUploadStatus] = useState<Record<FileKey, UploadStatus>>({
    marksheet: 'idle', aadhar: 'idle', photo: 'idle', signature: 'idle',
  });

  // Payment state
  const [applicationFee, setApplicationFee] = useState(500);
  const [couponCode, setCouponCode] = useState('');
  const [discount, setDiscount] = useState(0);
  const [couponMsg, setCouponMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isRazorpayLoaded, setIsRazorpayLoaded] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [paymentId, setPaymentId] = useState('');

  // Submit state
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isApiConnected, setIsApiConnected] = useState(true);

  // Email OTP verification state
  const [emailOtp, setEmailOtp] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [existingDraft, setExistingDraft] = useState<any>(null);

  // Dynamic Programs & Cycles
  const [programs, setPrograms] = useState<any[]>([]);
  const [loadingPrograms, setLoadingPrograms] = useState(true);

  const [appId, setAppId] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = window.localStorage.getItem('wmch_application_id');
      // Simple UUID regex check (8-4-4-4-12 hex digits)
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      
      if (stored && uuidRegex.test(stored)) {
        return stored;
      }
      
      // If invalid or missing, generate new one
      const newId = generateAppId();
      window.localStorage.setItem('wmch_application_id', newId);
      return newId;
    }
    return generateAppId();
  });
  const [isSaving, setIsSaving] = useState(false);

  const finalFee = Math.max(0, applicationFee - discount);
  const uploadedRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    if (typeof localStorage !== 'undefined' && appId && status !== 'success') {
      localStorage.setItem('wmch_application_id', appId);
    }
  }, [appId, status]);

  const saveDraft = useCallback(async (currentStepIndex: number, currentForm: FormData) => {
    if (!appId || !isApiConnected) return;

    // Validate before sending — skip draft save if minimum data isn't ready
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const hasValidEmail = currentForm.email?.trim() && emailRegex.test(currentForm.email.trim());
    const clampedStep = Math.max(0, Math.min(5, currentStepIndex));

    // Build sanitized payload
    const payload: Record<string, unknown> = {
      id: appId,
      currentStep: clampedStep,
      stepData: {
        personalInfo: {
          fullName: currentForm.fullName, email: currentForm.email, phone: currentForm.phone,
          dob: currentForm.dob, gender: currentForm.gender, fatherName: currentForm.fatherName,
          address: currentForm.address, city: currentForm.city, state: currentForm.state, pincode: currentForm.pincode,
        },
        education: {
          qualification: currentForm.qualification, board: currentForm.board,
          passingYear: currentForm.passingYear, percentage: currentForm.percentage,
          program: currentForm.program, session: currentForm.session,
        },
        documents: (Object.keys(files) as FileKey[]).filter(k => files[k]).map(k => ({ name: k, fileName: files[k]?.name })),
        payment: { paymentId: paymentId, feeAmount: finalFee, couponCode: couponCode || null, discount },
      },
    };

    if (currentForm.fullName?.trim()) payload.applicantName = currentForm.fullName.trim();
    if (hasValidEmail) payload.applicantEmail = currentForm.email.trim();
    if (currentForm.phone?.trim()) payload.applicantPhone = currentForm.phone.trim();

    setIsSaving(true);
    try {
      const res = await fetch(`${API_URL}/applications/draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        console.warn('Draft save rejected:', res.status, errData);
      }
      setIsApiConnected(true);
    } catch (err) {
      console.warn('Failed to save draft (API down)', err);
      setIsApiConnected(false);
    } finally {
      setIsSaving(false);
    }
  }, [appId, files, paymentId, finalFee, couponCode, discount, isApiConnected]);

  const set = (key: keyof FormData, val: string | boolean) => {
    setForm(p => ({ ...p, [key]: val }));
    // Clear field error on change
    if (fieldErrors[key]) {
      setFieldErrors(prev => { const next = { ...prev }; delete next[key]; return next; });
    }
  };

  const validateStep = (currentStep: number): boolean => {
    const errors: Record<string, string> = {};
    if (currentStep === 0) {
      if (!form.fullName?.trim()) errors.fullName = 'Full name is required.';
      if (!form.fatherName?.trim()) errors.fatherName = "Father's name is required.";
      if (!form.email?.trim()) errors.email = 'Email is required.';
      if (!emailVerified) errors.email = errors.email || 'Please verify your email address.';
      if (!form.phone?.trim()) errors.phone = 'Phone number is required.';
      else if (form.phone.replace(/\D/g, '').length < 10) errors.phone = 'Please enter a valid 10-digit phone number.';
      if (!form.dob) errors.dob = 'Date of birth is required.';
      if (!form.gender) errors.gender = 'Please select your gender.';
      if (!form.address?.trim()) errors.address = 'Address is required.';
      if (!form.city?.trim()) errors.city = 'City is required.';
      if (!form.state?.trim()) errors.state = 'State is required.';
      if (!form.pincode?.trim()) errors.pincode = 'Pincode is required.';
      else if (!/^\d{6}$/.test(form.pincode.trim())) errors.pincode = 'Please enter a valid 6-digit pincode.';
    } else if (currentStep === 1) {
      if (!form.qualification) errors.qualification = 'Please select your qualification.';
      if (!form.board?.trim()) errors.board = 'Board / University is required.';
      if (!form.passingYear) errors.passingYear = 'Please select your passing year.';
      if (!form.percentage?.trim()) errors.percentage = 'Percentage / CGPA is required.';
      if (!form.program) errors.program = 'Please select a program.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const next = () => {
    if (!isApiConnected) {
      alert("Cannot proceed. Server is currently unreachable. Please check your connection or try again later.");
      return;
    }
    if (!validateStep(step)) return;
    setStep(s => {
      const nextStep = Math.min(s + 1, STEPS.length - 1);
      saveDraft(nextStep, form);
      return nextStep;
    });
  };
  const prev = () => setStep(s => Math.max(s - 1, 0));

  // ── Fetch application fee & Health check ──
  useEffect(() => {
    const checkApi = () => {
      fetch(`${API_URL}/applications/fee`)
        .then(r => {
          if (!r.ok) throw new Error('API returning error');
          return r.json();
        })
        .then(d => {
          if (d.fee) setApplicationFee(Number(d.fee));
          setIsApiConnected(true);
        })
        .catch(() => {
          setIsApiConnected(false);
        });

      // Fetch open programs
      fetch(`${API_URL}/public/programs-open`)
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (d && d.success) {
            setPrograms(d.data || []);
          }
        })
        .catch(console.error)
        .finally(() => setLoadingPrograms(false));
    };

    checkApi();
    const interval = setInterval(checkApi, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, []);

  // ── Load Razorpay SDK ──
  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => setIsRazorpayLoaded(true);
    document.body.appendChild(script);
    return () => { document.body.removeChild(script); };
  }, []);

  // ── OTP cooldown timer ──
  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  // Reset email verification when email changes
  const handleEmailChange = (val: string) => {
    if (emailVerified && val !== form.email) {
      setEmailVerified(false);
      setOtpSent(false);
      setEmailOtp('');
      setOtpError(null);
    }
    set('email', val);
  };

  const sendEmailOtp = async () => {
    const email = form.email?.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setOtpError('Please enter a valid email address');
      return;
    }
    setOtpLoading(true);
    setOtpError(null);
    try {
      const res = await fetch(`${API_URL}/applications/send-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setOtpError(data.error || 'Failed to send verification code');
        return;
      }
      setOtpSent(true);
      setOtpCooldown(60);
    } catch {
      setOtpError('Failed to send code. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const verifyEmailOtp = async () => {
    setOtpLoading(true);
    setOtpError(null);
    try {
      const res = await fetch(`${API_URL}/applications/verify-email-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email.trim(), code: emailOtp }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setOtpError(data.error || 'Invalid code');
        return;
      }
      setEmailVerified(true);
      setOtpSent(false);

      if (data.data?.draft) {
        setExistingDraft(data.data.draft);
      } else {
        // If there's no existing draft for this email, we MUST generate a new ID
        // just in case the browser is holding onto a stale ID from a previous application.
        const freshId = generateAppId();
        setAppId(freshId);
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem('wmch_application_id', freshId);
        }
      }
    } catch {
      setOtpError('Verification failed. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  // ── Background file upload to server ──
  const uploadFileInBackground = useCallback(async (key: FileKey, file: File) => {
    if (uploadedRef.current[key]) return;

    setUploadStatus(p => ({ ...p, [key]: 'uploading' }));
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('applicationId', appId);
      formData.append('fieldName', FILE_FIELDS[key]);

      const res = await fetch(`${API_URL}/applications/upload`, {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Upload failed');
      }

      uploadedRef.current[key] = true;
      setUploadStatus(p => ({ ...p, [key]: 'uploaded' }));
    } catch (err) {
      console.error(`Upload failed for ${key}:`, err);
      setUploadStatus(p => ({ ...p, [key]: 'failed' }));
    }
  }, [appId]);

  const handleFileChange = useCallback((key: FileKey) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0] ?? null;
    if (!rawFile) return;

    // Validate: images only
    if (!ALLOWED_TYPES.includes(rawFile.type)) {
      alert(`Only image files are allowed (JPEG, PNG, WebP). You selected: ${rawFile.type || 'unknown type'}`);
      e.target.value = '';
      return;
    }

    // Validate: max 10 MB
    if (rawFile.size > MAX_FILE_SIZE) {
      alert(`${FILE_FIELDS[key]} must be under 10 MB. Your file is ${(rawFile.size / (1024 * 1024)).toFixed(1)} MB.`);
      e.target.value = '';
      return;
    }

    // Compress before storing/uploading
    setUploadStatus(p => ({ ...p, [key]: 'uploading' }));
    let file: File;
    try {
      file = await compressImage(rawFile);
    } catch {
      file = rawFile; // fallback to original if compression fails
    }

    setFiles(prev => ({ ...prev, [key]: file }));
    uploadedRef.current[key] = false;
    uploadFileInBackground(key, file);
  }, [uploadFileInBackground]);

  const allFilesUploaded = (Object.keys(FILE_FIELDS) as FileKey[]).every(k => files[k] !== null);

  // ── Validation ──
  const isStepValid = () => {
    if (step === 0) {
      return form.fullName?.trim() && form.email?.trim() && form.phone?.trim().length >= 10 && emailVerified;
    }
    if (step === 1) {
      return form.program && form.qualification;
    }
    if (step === 2) return allFilesUploaded;
    if (step === 3) return form.agreeTerms;
    return true;
  };

  // ── Coupon validation ──
  const applyCoupon = async () => {
    setCouponMsg(null);
    setDiscount(0);
    if (!couponCode.trim()) return;

    try {
      const res = await fetch(`${API_URL}/applications/validate-coupon`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponCode.toUpperCase() }),
      });
      const data = await res.json();

      if (!res.ok || data.error || !data.success) {
        setCouponMsg({ type: 'error', text: data.error || 'Invalid coupon' });
        return;
      }

      const { discountType, discountValue } = data.data;
      const discountAmount = discountType === 'PERCENTAGE'
        ? Math.floor(applicationFee * (Number(discountValue) / 100))
        : Number(discountValue);

      setDiscount(discountAmount);
      setCouponMsg({ type: 'success', text: `Coupon applied! You save ₹${discountAmount}` });
    } catch {
      setCouponMsg({ type: 'error', text: 'Failed to validate coupon' });
    }
  };

  // ── Razorpay Payment ──
  const handlePayment = () => {
    if (!RAZORPAY_KEY) {
      setErrorMsg('Payment gateway not configured. Please contact support.');
      return;
    }
    if (!isRazorpayLoaded || !window.Razorpay) {
      setErrorMsg('Payment system is loading. Please try again in a moment.');
      return;
    }

    try {
      const options = {
        key: RAZORPAY_KEY,
        amount: finalFee * 100,
        currency: 'INR',
        name: 'Wadeh Medical College & Hospital',
        description: 'Application Fee',
        handler: async (response: any) => {
          setPaymentId(response.razorpay_payment_id);
          setPaymentComplete(true);
          // Auto-submit on payment success
          await handleSubmitAfterPayment(response.razorpay_payment_id);
        },
        prefill: {
          name: form.fullName,
          email: form.email,
          contact: form.phone,
        },
        theme: { color: '#1e3a5f' },
        modal: {
          ondismiss: () => {
            setErrorMsg('Payment cancelled. Please complete payment to submit your application.');
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (response: any) => {
        setErrorMsg(response.error.description || 'Payment failed. Please try again.');
      });
      rzp.open();
    } catch (err) {
      console.error('Payment init error:', err);
      setErrorMsg('Could not initialize payment. Please disable ad-blockers and try again.');
    }
  };

  // ── Final Submission (called after payment) ──
  const handleSubmitAfterPayment = async (payId: string) => {
    setStatus('submitting');
    setErrorMsg('');
    const applicationId = appId; // Use the same ID used during file uploads

    try {
      // Re-upload any files that failed during background upload
      const failedUploads = (Object.keys(FILE_FIELDS) as FileKey[]).filter(
        k => files[k] && !uploadedRef.current[k]
      );
      for (const key of failedUploads) {
        if (files[key]) {
          const formData = new FormData();
          formData.append('file', files[key]!);
          formData.append('applicationId', applicationId);
          formData.append('fieldName', FILE_FIELDS[key]);
          await fetch(`${API_URL}/applications/upload`, { method: 'POST', body: formData });
        }
      }

      // Save to Supabase via API
      const res = await fetch(`${API_URL}/applications/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: applicationId,
          applicantName: form.fullName,
          applicantEmail: form.email,
          applicantPhone: form.phone,
          programId: form.program, 
          status: 'SUBMITTED', 
          currentStep: 5,
          paymentId: payId,
          feeAmount: finalFee,
          couponCode: couponCode || null,
          stepData: {
            personalInfo: {
              fullName: form.fullName, email: form.email, phone: form.phone,
              dob: form.dob, gender: form.gender, fatherName: form.fatherName,
              address: form.address, city: form.city, state: form.state, pincode: form.pincode,
            },
            education: {
              qualification: form.qualification, board: form.board,
              passingYear: form.passingYear, percentage: form.percentage,
              program: form.program, session: form.session,
            },
            payment: { paymentId: payId, feeAmount: finalFee, couponCode: couponCode || null, discount },
          },
          // documents are already stored in DB by the upload endpoint
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: 'Server error' }));
        throw new Error(err.error || 'Failed to save application');
      }

      const result = await res.json();
      const confirmedAppId = result.data?.id || applicationId;

      setAppId(confirmedAppId); // The raw UUID returned from server
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('wmch_application_id');
      }
      
      // Generate and download PDF receipt
      try {
        const { generateApplicationPDF } = await import('../../utils/pdfGenerator');
        // Resolve program display name from ID
        const selectedProg = programs.find((p: any) => p.id === form.program);
        const programName = selectedProg
          ? `${selectedProg.shortName} — ${selectedProg.durationDisplay}`
          : form.program;

        await generateApplicationPDF({
          applicationId: confirmedAppId,
          paymentId: payId,
          amount: finalFee,
          date: new Date().toLocaleDateString('en-IN'),
          applicantJson: {
            fullName: form.fullName,
            email: form.email,
            phone: form.phone,
            programName,
            session: form.session,
            dob: form.dob,
            gender: form.gender,
            fatherName: form.fatherName,
            address: form.address,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
            qualification: form.qualification,
            board: form.board,
            passingYear: form.passingYear,
            percentage: form.percentage,
          },
        });
      } catch (pdfErr) {
        console.error('PDF generation failed:', pdfErr);
        // Don't block success state if PDF fails
      }

      setStatus('success');
    } catch (err: any) {
      console.error('Submission error:', err);
      setErrorMsg(err.message || 'Something went wrong. Please try again.');
      setStatus('error');
    }
  };

  // ── Success Screen ──
  if (status === 'success') {
    return (
      <div className="max-w-xl mx-auto text-center py-16 bg-white rounded-3xl shadow-lg border border-[var(--color-surface-2)]">
        <div className="w-24 h-24 rounded-full bg-[var(--color-primary-50)] flex items-center justify-center mx-auto mb-8">
          <svg className="w-12 h-12 text-[var(--color-primary-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
        </div>
        <h2 className="text-4xl font-bold text-[var(--color-foreground)] mb-4">Application Submitted!</h2>
        <div className="mx-auto max-w-xs bg-[var(--color-surface)] rounded-xl px-6 py-4 mb-4 border border-[var(--color-border)]">
          <p className="text-xs text-[var(--color-muted)] uppercase tracking-widest mb-1">Application ID</p>
          <p className="text-xl font-mono font-bold text-[var(--color-primary-600)]">{appId}</p>
        </div>
        {paymentId && (
          <div className="mx-auto max-w-xs bg-green-50 rounded-xl px-6 py-3 mb-6 border border-green-200">
            <p className="text-xs text-green-600 uppercase tracking-widest mb-1">Payment ID</p>
            <p className="text-sm font-mono font-semibold text-green-700">{paymentId}</p>
            <p className="text-xs text-green-600 mt-1">₹{finalFee} paid</p>
          </div>
        )}
        <p className="text-[var(--color-muted)] mb-8 px-6 text-lg leading-relaxed">
          A confirmation email will be sent to <strong>{form.email}</strong>. Our admissions team will review your application within 24-48 hours.
        </p>
      </div>
    );
  }

  // ── Check if completely closed ──
  if (!loadingPrograms && programs.length === 0) {
    return (
      <div className="max-w-xl mx-auto text-center py-16 bg-white rounded-3xl shadow-lg border border-[var(--color-surface-2)] animate-fade-in">
        <div className="w-24 h-24 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-8 border-4 border-white shadow-sm">
          <svg className="w-10 h-10 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
        </div>
        <h2 className="text-3xl font-bold text-[var(--color-foreground)] mb-4">Admissions Closed</h2>
        <p className="text-[var(--color-muted)] mb-8 px-6 text-lg leading-relaxed max-w-sm mx-auto">
          We are currently not accepting any new applications. Please check back later or contact the admissions office for updates on upcoming admission cycles.
        </p>
        <div className="flex justify-center gap-4">
          <a href="/" className="inline-flex px-8 py-4 bg-[var(--color-surface-2)] text-[var(--color-foreground)] font-semibold rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-surface)] transition-all cursor-pointer">
            Return to Home
          </a>
        </div>
      </div>
    );
  }

  if (loadingPrograms) {
    return (
      <div className="max-w-xl mx-auto text-center py-24 bg-white/80 rounded-3xl border border-white/50 backdrop-blur-sm animate-pulse">
        <div className="w-12 h-12 border-4 border-[var(--color-primary-200)] border-t-[var(--color-primary-600)] rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-[var(--color-muted)] font-medium">Checking admission cycles...</p>
      </div>
    );
  }

  // ── Shared Styles ──
  const inputBase = "w-full px-5 py-4 border rounded-xl bg-[var(--color-surface)] text-[var(--color-foreground)] focus:outline-none focus:ring-2 focus:border-transparent focus:bg-white transition-all duration-200 placeholder:text-gray-400";
  const inputClass = `${inputBase} border-[var(--color-border)] focus:ring-[var(--color-primary-300)]`;
  const inputErrorClass = `${inputBase} border-red-400 focus:ring-red-400`;
  const fieldInput = (key: keyof FormData) => fieldErrors[key] ? inputErrorClass : inputClass;
  const fieldError = (key: keyof FormData) => fieldErrors[key] ? <p className="text-red-500 text-xs mt-1.5 ml-1">{fieldErrors[key]}</p> : null;
  const labelClass = "block text-sm font-semibold text-[var(--color-foreground)] mb-2 ml-1";
  const selectWrap = (children: React.ReactNode) => (
    <div className="relative">
      {children}
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-500">
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </div>
    </div>
  );
  const progress = (step / (STEPS.length - 1)) * 100;

  const uploadStatusIcon = (s: UploadStatus) => {
    if (s === 'uploading') return <span className="text-xs text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full font-medium animate-pulse">Uploading…</span>;
    if (s === 'uploaded') return <span className="text-xs text-green-600 bg-green-50 px-2 py-0.5 rounded-full font-medium">✓ Uploaded</span>;
    if (s === 'failed') return <span className="text-xs text-red-600 bg-red-50 px-2 py-0.5 rounded-full font-medium">✗ Failed</span>;
    return null;
  };

  return (
    <>
      <div className="text-center mb-16 animate-fade-in transition-opacity duration-300">
        <span className="inline-block py-1 px-3 rounded-full bg-[var(--color-primary-50)] text-[var(--color-primary-700)] text-sm font-semibold tracking-wide uppercase mb-4">
          Admissions Open
        </span>
        <h1 className="font-[var(--font-display)] text-5xl md:text-6xl font-bold text-[var(--color-foreground)] mb-6 tracking-tight">
          Start Your Journey<br />
          <span className="gradient-text">at WMCH</span>
        </h1>
        <p className="text-lg text-[var(--color-muted)] max-w-2xl mx-auto leading-relaxed">
          Complete the application form below to take the first step towards a
          distinguished career in Electro-Homeopathy.
        </p>
      </div>

      <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/50 p-6 sm:p-10 relative overflow-hidden">
        {/* Top Progress Bar */}
      <div className="absolute top-0 left-0 h-1.5 bg-[var(--color-primary-100)] w-full">
        <div className="h-full bg-[var(--color-primary-500)] transition-all duration-500 ease-in-out" style={{ width: `${progress}%` }}></div>
      </div>

      {/* Offline Warning Banner */}
      {!isApiConnected && (
        <div className="mb-8 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-fade-in relative z-10">
          <svg className="w-5 h-5 text-red-500 mt-0.5 shrink-0 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <h4 className="text-sm font-bold text-red-800">Connection Error</h4>
            <p className="text-xs text-red-700 mt-1">
              We're currently unable to connect to the server. You can fill out the form, but cannot proceed to the next step or submit until the connection is restored.
            </p>
          </div>
        </div>
      )}

      {/* Stepper */}
      <div className="mb-12 relative z-10">
        <div className="flex items-center justify-between">
          {STEPS.map((s, i) => {
            const isActive = i === step;
            const isCompleted = i < step;
            return (
              <div key={s} className="flex flex-col items-center relative group">
                <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-sm sm:text-base font-bold transition-all duration-300 relative z-10 ${
                  isActive ? 'bg-[var(--color-primary-500)] text-white shadow-lg scale-110 ring-4 ring-[var(--color-primary-100)]' :
                  isCompleted ? 'bg-[var(--color-primary-100)] text-[var(--color-primary-600)]' :
                  'bg-[var(--color-surface-2)] text-[var(--color-muted)]'
                }`}>
                  {isCompleted ? (
                    <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                  ) : i + 1}
                </div>
                <span className={`mt-3 text-[10px] sm:text-xs font-semibold transition-colors duration-300 absolute -bottom-8 w-max text-center ${
                  isActive ? 'text-[var(--color-primary-600)]' : 'text-[var(--color-muted)] opacity-0 group-hover:opacity-100 sm:opacity-100'
                }`}>
                  {s}
                </span>
              </div>
            );
          })}
          <div className="absolute top-5 sm:top-6 left-0 w-full h-0.5 bg-[var(--color-surface-2)] -z-0 rounded-full"></div>
        </div>
      </div>

      <div className="text-center mb-8">
        <h3 className="text-2xl font-bold text-[var(--color-foreground)]">{STEPS[step]}</h3>
        {isSaving && <p className="text-xs text-[var(--color-muted)] mt-1 animate-pulse">Saving draft...</p>}
      </div>

      <div className="min-h-[420px]">

        {/* ── Step 0: Personal Info ── */}
        {step === 0 && (
          existingDraft ? (
            <div className="space-y-6 text-center animate-fade-in p-8 border rounded-2xl bg-[var(--color-surface)] border-[var(--color-border)] mt-8">
              <div className="w-16 h-16 rounded-full bg-[var(--color-primary-50)] flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-[var(--color-primary-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              </div>
              <h3 className="text-xl font-bold text-[var(--color-foreground)]">Draft Found</h3>
              <p className="text-[var(--color-muted)] max-w-sm mx-auto">
                We found an incomplete application associated with this email. Would you like to proceed with your saved progress?
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-4 mt-8">
                <button
                  type="button"
                  onClick={async () => {
                    setOtpLoading(true);
                    try {
                      await fetch(`${API_URL}/applications/draft`, {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: existingDraft.id })
                      });
                    } catch (e) {
                      console.error("Failed to delete draft", e);
                    }
                    setOtpLoading(false);
                    setExistingDraft(null);
                    const newId = generateAppId();
                    setAppId(newId);
                    if (typeof window !== 'undefined' && window.localStorage) {
                      window.localStorage.setItem('wmch_application_id', newId);
                    }
                  }}
                  disabled={otpLoading}
                  className="px-6 py-3 rounded-xl font-semibold text-[var(--color-foreground)] bg-white border border-[var(--color-border)] hover:bg-gray-50 transition-colors disabled:opacity-50 shadow-sm"
                >
                  Discard & Start Fresh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAppId(existingDraft.id);
                    if (typeof window !== 'undefined' && window.localStorage) {
                      window.localStorage.setItem('wmch_application_id', existingDraft.id);
                    }
                    if (existingDraft.stepData) {
                       const personal = existingDraft.stepData.personalInfo || {};
                       const edu = existingDraft.stepData.education || {};
                       setForm(prev => ({
                         ...prev,
                         fullName: personal.fullName || prev.fullName,
                         phone: personal.phone || prev.phone,
                         dob: personal.dob || prev.dob,
                         gender: personal.gender || prev.gender,
                         fatherName: personal.fatherName || prev.fatherName,
                         address: personal.address || prev.address,
                         city: personal.city || prev.city,
                         state: personal.state || prev.state,
                         pincode: personal.pincode || prev.pincode,
                         qualification: edu.qualification || prev.qualification,
                         board: edu.board || prev.board,
                         passingYear: edu.passingYear || prev.passingYear,
                         percentage: edu.percentage || prev.percentage,
                         program: edu.program || prev.program,
                         session: edu.session || prev.session,
                       }));
                    }
                    setStep(Math.max(1, existingDraft.currentStep));
                    setExistingDraft(null);
                  }}
                  className="px-6 py-3 rounded-xl font-semibold text-white bg-[var(--color-primary-500)] hover:bg-[var(--color-primary-600)] transition-colors shadow-sm"
                >
                  Proceed with Draft
                </button>
              </div>
            </div>
          ) : (
          <div className="space-y-6 animate-count-up">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div><label className={labelClass}>Full Name *</label><input className={fieldInput('fullName')} value={form.fullName} onChange={e => set('fullName', e.target.value)} placeholder="e.g. Rahul Sharma" />{fieldError('fullName')}</div>
              <div><label className={labelClass}>Father's Name *</label><input className={fieldInput('fatherName')} value={form.fatherName} onChange={e => set('fatherName', e.target.value)} placeholder="Father's full name" />{fieldError('fatherName')}</div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className={labelClass}>Email Address * {emailVerified && <span className="text-green-600 text-xs font-medium ml-1">✓ Verified</span>}</label>
                <div className="flex gap-2">
                  <input type="email" className={`${fieldInput('email')} ${emailVerified ? 'bg-green-50 border-green-300' : ''}`} value={form.email} onChange={e => handleEmailChange(e.target.value)} placeholder="you@example.com" disabled={emailVerified} />
                  {!emailVerified && (
                    <button
                      type="button"
                      onClick={sendEmailOtp}
                      disabled={otpLoading || !form.email?.trim() || otpCooldown > 0}
                      className="shrink-0 px-4 py-3 rounded-xl text-sm font-semibold bg-[var(--color-primary-500)] text-white hover:bg-[var(--color-primary-600)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    >
                      {otpLoading ? 'Sending...' : otpCooldown > 0 ? `Resend (${otpCooldown}s)` : otpSent ? 'Resend' : 'Verify'}
                    </button>
                  )}
                </div>
                {otpSent && !emailVerified && (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-[var(--color-muted)]">Enter the 6-digit code sent to your email</p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={emailOtp}
                        onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                        placeholder="123456"
                        className={`${inputClass} text-center tracking-[0.3em] font-mono`}
                      />
                      <button
                        type="button"
                        onClick={verifyEmailOtp}
                        disabled={otpLoading || emailOtp.length !== 6}
                        className="shrink-0 px-4 py-3 rounded-xl text-sm font-semibold bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {otpLoading ? 'Checking...' : 'Submit'}
                      </button>
                    </div>
                  </div>
                )}
                {otpError && <p className="text-xs text-red-500 mt-1">{otpError}</p>}
                {fieldError('email')}
              </div>
              <div><label className={labelClass}>Phone Number *</label><input type="tel" className={fieldInput('phone')} value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+91 98765 43210" />{fieldError('phone')}</div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div><label className={labelClass}>Date of Birth *</label><input type="date" className={fieldInput('dob')} value={form.dob} onChange={e => set('dob', e.target.value)} />{fieldError('dob')}</div>
              <div>
                <label className={labelClass}>Gender *</label>
                {selectWrap(
                  <select className={`${fieldInput('gender')} appearance-none cursor-pointer`} value={form.gender} onChange={e => set('gender', e.target.value)}>
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                )}
                {fieldError('gender')}
              </div>
            </div>
            <div><label className={labelClass}>Permanent Address *</label><textarea className={fieldInput('address') as string} rows={2} value={form.address} onChange={e => set('address', e.target.value)} placeholder="House No, Street, Landmark" />{fieldError('address')}</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div><label className={labelClass}>City *</label><input className={fieldInput('city')} value={form.city} onChange={e => set('city', e.target.value)} placeholder="City" />{fieldError('city')}</div>
              <div><label className={labelClass}>State *</label><input className={fieldInput('state')} value={form.state} onChange={e => set('state', e.target.value)} placeholder="State" />{fieldError('state')}</div>
              <div><label className={labelClass}>Pincode *</label><input className={fieldInput('pincode')} value={form.pincode} onChange={e => set('pincode', e.target.value)} placeholder="Pincode" />{fieldError('pincode')}</div>
            </div>
          </div>
          )
        )}

        {/* ── Step 1: Education & Program ── */}
        {step === 1 && (
          <div className="space-y-6 animate-count-up">
            <div className="border-b border-[var(--color-border)] pb-2 mb-4">
              <p className="text-sm font-semibold text-[var(--color-muted)] uppercase tracking-wider">Academic Background</p>
            </div>
            <div>
              <label className={labelClass}>Highest Qualification *</label>
              {selectWrap(
                <select className={`${fieldInput('qualification')} appearance-none cursor-pointer`} value={form.qualification} onChange={e => set('qualification', e.target.value)}>
                  <option value="">Select Level</option>
                  <option value="10th">10th Pass (Matriculation)</option>
                  <option value="12th">10+2 (Higher Secondary)</option>
                  <option value="bems">B.E.M.S.</option>
                  <option value="md">M.D. (Electro-Homeopathy)</option>
                  <option value="other">Other Graduate/Post-Graduate</option>
                </select>
              )}
              {fieldError('qualification')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div><label className={labelClass}>Board / University *</label><input className={fieldInput('board')} value={form.board} onChange={e => set('board', e.target.value)} placeholder="e.g. WBCHSE, CBSE" />{fieldError('board')}</div>
              <div>
                <label className={labelClass}>Year of Passing *</label>
                {selectWrap(
                  <select className={`${fieldInput('passingYear')} appearance-none cursor-pointer`} value={form.passingYear} onChange={e => set('passingYear', e.target.value)}>
                    <option value="">Select Year</option>
                    {Array.from({ length: 30 }, (_, i) => new Date().getFullYear() - i).map(y => (
                      <option key={y} value={String(y)}>{y}</option>
                    ))}
                  </select>
                )}
                {fieldError('passingYear')}
              </div>
              <div><label className={labelClass}>Percentage / CGPA *</label><input className={fieldInput('percentage')} value={form.percentage} onChange={e => set('percentage', e.target.value)} placeholder="e.g. 75%" />{fieldError('percentage')}</div>
            </div>

            <div className="border-b border-[var(--color-border)] pb-2 mb-4 mt-8">
              <p className="text-sm font-semibold text-[var(--color-muted)] uppercase tracking-wider">Program Selection</p>
            </div>
            <div>
              <div>
                <label className={labelClass}>Program of Interest *</label>
                {selectWrap(
                  <select className={`${fieldInput('program')} appearance-none cursor-pointer`} value={form.program} onChange={e => {
                    const progId = e.target.value;
                    const prog = programs.find((p: any) => p.id === progId);
                    setForm((prev) => ({ 
                      ...prev, 
                      program: progId,
                      // Automatically set the cycle session text based on the program's currently open cycle
                      session: prog && prog.admissionCycles?.[0] ? `${prog.admissionCycles[0].year}-${prog.admissionCycles[0].year + 1}` : '' 
                    }));
                    if (fieldErrors.program) {
                      setFieldErrors(prev => { const next = { ...prev }; delete next.program; return next; });
                    }
                  }}>
                    <option value="">Select Program</option>
                    {programs.map((prog: any) => {
                      // Determine eligibility based on qualification
                      let isEligible = true;
                      const q = form.qualification;
                      if (q === '10th') {
                        isEligible = prog.degreeType === 'CEMS';
                      } else if (q === '12th') {
                        isEligible = prog.degreeType === 'BEMS' || prog.degreeType === 'DEMS' || prog.degreeType === 'CEMS';
                      } else if (q === 'bems') {
                        isEligible = prog.degreeType === 'MD' || prog.degreeType === 'BEMS' || prog.degreeType === 'DEMS' || prog.degreeType === 'CEMS';
                      } else if (q === 'md') {
                        isEligible = prog.degreeType === 'PHD' || prog.degreeType === 'MD' || prog.degreeType === 'BEMS' || prog.degreeType === 'DEMS' || prog.degreeType === 'CEMS';
                      }

                      if (!isEligible && q) return null; // hide if strict qualification check fails

                      const cycle = prog.admissionCycles?.[0];

                      return (
                        <option key={prog.id} value={prog.id}>
                          {prog.shortName} — {prog.durationDisplay} {cycle ? `(Intake ${cycle.year})` : ''}
                        </option>
                      );
                    })}
                  </select>
                )}
                {fieldError('program')}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2: Document Upload (background upload) ── */}
        {step === 2 && (
          <div className="space-y-5 animate-count-up">
            <div className="flex items-center gap-3 p-4 bg-[var(--color-primary-50)] text-[var(--color-primary-800)] rounded-xl border border-[var(--color-primary-200)] text-sm mb-2">
              <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
              <span>Upload documents below (images only — JPEG, PNG, WebP). <strong>Max 10 MB</strong> per file. Files are <strong>auto-compressed</strong> to save space.</span>
            </div>

            {(Object.keys(FILE_FIELDS) as FileKey[]).map(key => (
              <div
                key={key}
                className={`p-5 rounded-2xl border-2 transition-all ${
                  files[key]
                    ? uploadStatus[key] === 'uploaded' ? 'border-green-400 bg-green-50/30' :
                      uploadStatus[key] === 'uploading' ? 'border-amber-400 bg-amber-50/30' :
                      uploadStatus[key] === 'failed' ? 'border-red-300 bg-red-50/30' :
                      'border-[var(--color-primary-400)] bg-[var(--color-primary-50)]/50'
                    : 'border-[var(--color-border)] hover:border-[var(--color-primary-300)] bg-[var(--color-surface)]'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-semibold text-[var(--color-foreground)] flex items-center gap-2">
                    {uploadStatus[key] === 'uploaded' ? (
                      <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                    ) : uploadStatus[key] === 'uploading' ? (
                      <svg className="w-5 h-5 text-amber-500 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                    ) : (
                      <svg className="w-5 h-5 text-[var(--color-muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
                    )}
                    {FILE_FIELDS[key]} <span className="text-red-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {files[key] && <span className="text-xs text-[var(--color-muted)]">{(files[key]!.size / 1024).toFixed(0)} KB</span>}
                    {uploadStatusIcon(uploadStatus[key])}
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic"
                  onChange={handleFileChange(key)}
                  className="block w-full text-sm text-[var(--color-muted)] file:mr-4 file:py-2.5 file:px-5 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-[var(--color-primary-500)] file:text-white hover:file:bg-[var(--color-primary-600)] file:cursor-pointer file:transition-colors"
                />
                {files[key] && <p className="mt-2 text-xs text-[var(--color-muted)] truncate">✓ {files[key]!.name}</p>}
              </div>
            ))}
          </div>
        )}

        {/* ── Step 3: Review ── */}
        {step === 3 && (
          <div className="space-y-6 animate-count-up">
            <div className="bg-white border border-[var(--color-border)] rounded-xl overflow-hidden shadow-sm">
              <div className="bg-[var(--color-surface-2)] px-6 py-4 border-b border-[var(--color-border)]">
                <h4 className="font-semibold text-[var(--color-foreground)]">Review Your Application</h4>
              </div>
              <div className="divide-y divide-[var(--color-border)] text-sm">
                {[
                  ['Full Name', form.fullName],
                  ['Father\'s Name', form.fatherName],
                  ['Email', form.email],
                  ['Phone', form.phone],
                  ['Date of Birth', form.dob],
                  ['Gender', form.gender],
                  ['Address', `${form.address}, ${form.city}, ${form.state} — ${form.pincode}`],
                  ['Qualification', form.qualification],
                  ['Board', form.board],
                  ['Passing Year', form.passingYear],
                  ['Percentage', form.percentage],
                  ['Program', form.program.toUpperCase()],
                  ['Session', form.session],
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-1 sm:grid-cols-3 px-6 py-3 hover:bg-[var(--color-surface)]/50 transition-colors">
                    <span className="text-[var(--color-muted)] font-medium">{label}</span>
                    <span className="text-[var(--color-foreground)] sm:col-span-2">{value || '—'}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Documents Summary */}
            <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-5">
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <svg className="w-4 h-4 text-[var(--color-primary-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                Documents
              </h4>
              {(Object.keys(FILE_FIELDS) as FileKey[]).map(key => (
                <div key={key} className="flex items-center gap-2 text-sm py-1">
                  {files[key] ? <span className="text-green-500">✓</span> : <span className="text-red-400">✗</span>}
                  <span>{FILE_FIELDS[key]}</span>
                </div>
              ))}
            </div>

            {/* Declaration */}
            <div className="flex px-4 py-3 rounded-xl hover:bg-[var(--color-surface)] border border-transparent hover:border-[var(--color-border)] transition-all cursor-pointer">
              <label className="flex items-start gap-4 cursor-pointer w-full">
                <div className="relative flex items-center mt-0.5">
                  <input type="checkbox" checked={form.agreeTerms} onChange={e => set('agreeTerms', e.target.checked)} className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border border-slate-300 transition-all checked:border-[var(--color-primary-500)] checked:bg-[var(--color-primary-500)]" />
                  <svg className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white opacity-0 peer-checked:opacity-100" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                </div>
                <div className="text-sm">
                  <span className="font-medium text-[var(--color-foreground)]">I declare that the information provided is true and correct.</span>
                  <p className="text-[var(--color-muted)] mt-1">I understand that any discrepancy may lead to cancellation of admission. I agree to the rules and regulations of WMCH.</p>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* ── Step 4: Payment ── */}
        {step === 4 && (
          <div className="space-y-6 animate-count-up">
            {paymentComplete ? (
              <div className="text-center py-8">
                <div className="w-20 h-20 mx-auto mb-4 bg-green-100 rounded-full flex items-center justify-center">
                  <svg className="w-10 h-10 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                </div>
                <h4 className="text-xl font-bold text-green-700 mb-2">Payment Successful!</h4>
                <p className="text-sm text-[var(--color-muted)] mb-2">Amount paid: <strong className="text-green-700">₹{finalFee}</strong></p>
                <p className="text-xs font-mono text-[var(--color-muted)] mb-2">Payment ID: {paymentId}</p>
                {status === 'submitting' && (
                  <div className="flex items-center justify-center gap-2 mt-4 text-[var(--color-primary-600)]">
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                    <span className="text-sm font-medium">Submitting your application...</span>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="text-center mb-4">
                  <p className="text-[var(--color-muted)]">Complete payment to submit your application</p>
                </div>

                {/* Fee Breakdown */}
                <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
                  <div className="px-6 py-4 bg-[var(--color-surface-2)] border-b border-[var(--color-border)]">
                    <h4 className="font-semibold text-[var(--color-foreground)]">Fee Summary</h4>
                  </div>
                  <div className="px-6 py-4 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-[var(--color-muted)]">Application Fee</span>
                      <span className="font-medium">₹{applicationFee}</span>
                    </div>
                    {discount > 0 && (
                      <div className="flex justify-between text-sm text-green-600">
                        <span>Coupon Discount</span>
                        <span className="font-medium">−₹{discount}</span>
                      </div>
                    )}
                    <div className="border-t border-[var(--color-border)] pt-3 flex justify-between">
                      <span className="font-bold text-[var(--color-foreground)]">Total</span>
                      <span className="text-2xl font-bold text-[var(--color-primary-600)]">₹{finalFee}</span>
                    </div>
                  </div>
                </div>

                {/* Coupon */}
                <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl p-5">
                  <label className="text-sm font-semibold text-[var(--color-foreground)] mb-3 block">Have a coupon code?</label>
                  <div className="flex gap-3">
                    <input
                      className={`${inputClass} flex-1`}
                      placeholder="Enter coupon code"
                      value={couponCode}
                      onChange={e => setCouponCode(e.target.value.toUpperCase())}
                      onKeyDown={e => e.key === 'Enter' && applyCoupon()}
                    />
                    <button
                      onClick={applyCoupon}
                      className="px-6 py-3 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-xl font-semibold text-sm hover:bg-[var(--color-primary-50)] hover:border-[var(--color-primary-300)] transition-all cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {couponMsg && (
                    <p className={`mt-2 text-sm font-medium ${couponMsg.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                      {couponMsg.text}
                    </p>
                  )}
                </div>

                {/* Pay Button */}
                <button
                  onClick={handlePayment}
                  disabled={status === 'submitting' || !isApiConnected}
                  className="w-full py-4 bg-[var(--color-primary-500)] text-white font-bold text-lg rounded-xl hover:bg-[var(--color-primary-600)] transition-all hover:-translate-y-1 shadow-lg hover:shadow-xl flex items-center justify-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                  Pay ₹{finalFee} & Submit Application
                </button>
                <p className="text-center text-xs text-[var(--color-muted)] flex items-center justify-center gap-1">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                  Secured by Razorpay • 100% Safe Payment
                </p>
              </>
            )}

            {errorMsg && (
              <div className="p-4 rounded-xl bg-red-50 text-red-700 border border-red-200 flex items-center gap-2 text-sm">
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {errorMsg}
              </div>
            )}

            {status === 'error' && (
              <div className="p-4 rounded-xl bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
                <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                {errorMsg || 'Something went wrong. Please try again.'}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Navigation ── */}
      <div className="flex items-center justify-between mt-10 pt-8 border-t border-[var(--color-border)]">
        <button
          onClick={prev}
          disabled={step === 0}
          className={`px-8 py-3.5 text-sm font-semibold rounded-xl border transition-all flex items-center gap-2 ${step === 0 ? 'opacity-0 pointer-events-none' : 'border-[var(--color-border)] text-[var(--color-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-foreground)] cursor-pointer'}`}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Back
        </button>

        {step < 2 ? (
          /* Steps 0-1: Normal continue */
          <button
            onClick={next}
            className={`px-8 py-3.5 text-sm font-semibold rounded-xl bg-[var(--color-primary-500)] text-white hover:bg-[var(--color-primary-600)] transition-all flex items-center gap-2 cursor-pointer ${!isStepValid() ? 'opacity-60 cursor-not-allowed' : 'hover:-translate-y-1 shadow-md hover:shadow-lg'}`}
          >
            Continue
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </button>
        ) : step === 2 ? (
          /* Step 2 (Documents): require all files */
          <button
            onClick={next}
            disabled={!allFilesUploaded}
            className={`px-8 py-3.5 text-sm font-semibold rounded-xl bg-[var(--color-primary-500)] text-white hover:bg-[var(--color-primary-600)] transition-all shadow-md flex items-center gap-2 cursor-pointer ${!allFilesUploaded ? 'opacity-60 cursor-not-allowed' : 'hover:-translate-y-1 hover:shadow-lg'}`}
          >
            Continue to Review
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </button>
        ) : step === 3 ? (
          /* Step 3 (Review): proceed to payment */
          <button
            onClick={next}
            disabled={!form.agreeTerms}
            className={`px-8 py-3.5 text-sm font-semibold rounded-xl bg-[var(--color-primary-500)] text-white hover:bg-[var(--color-primary-600)] transition-all shadow-md flex items-center gap-2 cursor-pointer ${!form.agreeTerms ? 'opacity-60 cursor-not-allowed' : 'hover:-translate-y-1 hover:shadow-lg'}`}
          >
            Continue to Payment
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
          </button>
        ) : (
          /* Step 4 (Payment): pay button is in the step content, no nav button needed */
          null
        )}
      </div>
    </div>
    </>
  );
}
