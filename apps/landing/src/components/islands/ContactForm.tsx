'use client';
import { useState } from 'react';


type FormState = 'idle' | 'submitting' | 'success' | 'error';

export function ContactForm() {
  const [state, setState] = useState<FormState>('idle');
  const [formData, setFormData] = useState({
    name: '', email: '', phone: '', subject: '', message: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('submitting');
    try {
      // TODO: connect to Supabase edge function
      await new Promise(r => setTimeout(r, 1200));
      setState('success');
      setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch {
      setState('error');
    }
  };

  if (state === 'success') {
    return (
      <div className="bg-[var(--color-primary-50)] border border-[var(--color-primary-200)] rounded-2xl p-8 text-center">
        <div className="w-14 h-14 rounded-full bg-[var(--color-primary-100)] flex items-center justify-center mx-auto mb-4">
          <svg className="w-7 h-7 text-[var(--color-primary-500)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="font-[var(--font-display)] text-xl font-bold text-[var(--color-foreground)] mb-2">Message Sent!</h3>
        <p className="text-[var(--color-muted)] text-sm">We'll get back to you within 24 hours.</p>
        <button onClick={() => setState('idle')} className="mt-4 text-[var(--color-primary-500)] text-sm font-medium hover:underline cursor-pointer">
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-[var(--color-foreground)] mb-1.5">Full Name *</label>
          <input
            id="name" type="text" required
            value={formData.name} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
            className="w-full px-4 py-3 border border-[var(--color-border)] rounded-xl bg-white text-[var(--color-foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-300)] focus:border-transparent transition-all"
            placeholder="Your name"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-[var(--color-foreground)] mb-1.5">Email *</label>
          <input
            id="email" type="email" required
            value={formData.email} onChange={e => setFormData(p => ({ ...p, email: e.target.value }))}
            className="w-full px-4 py-3 border border-[var(--color-border)] rounded-xl bg-white text-[var(--color-foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-300)] focus:border-transparent transition-all"
            placeholder="you@email.com"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="phone" className="block text-sm font-medium text-[var(--color-foreground)] mb-1.5">Phone</label>
          <input
            id="phone" type="tel"
            value={formData.phone} onChange={e => setFormData(p => ({ ...p, phone: e.target.value }))}
            className="w-full px-4 py-3 border border-[var(--color-border)] rounded-xl bg-white text-[var(--color-foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-300)] focus:border-transparent transition-all"
            placeholder="+91 9876543210"
          />
        </div>
        <div>
          <label htmlFor="subject" className="block text-sm font-medium text-[var(--color-foreground)] mb-1.5">Subject *</label>
          <select
            id="subject" required
            value={formData.subject} onChange={e => setFormData(p => ({ ...p, subject: e.target.value }))}
            className="w-full px-4 py-3 border border-[var(--color-border)] rounded-xl bg-white text-[var(--color-foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-300)] focus:border-transparent transition-all cursor-pointer"
          >
            <option value="">Select a subject</option>
            <option value="admissions">Admissions Inquiry</option>
            <option value="programs">Program Information</option>
            <option value="hospital">Hospital Services</option>
            <option value="placement">Placement Support</option>
            <option value="other">General Inquiry</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="message" className="block text-sm font-medium text-[var(--color-foreground)] mb-1.5">Message *</label>
        <textarea
          id="message" rows={5} required
          value={formData.message} onChange={e => setFormData(p => ({ ...p, message: e.target.value }))}
          className="w-full px-4 py-3 border border-[var(--color-border)] rounded-xl bg-white text-[var(--color-foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-primary-300)] focus:border-transparent transition-all resize-none"
          placeholder="How can we help you?"
        />
      </div>
      {state === 'error' && (
        <p className="text-red-600 text-sm">Something went wrong. Please try again.</p>
      )}
      <button
        type="submit"
        disabled={state === 'submitting'}
        className="w-full sm:w-auto px-8 py-3.5 bg-[var(--color-primary-500)] text-white font-semibold rounded-xl hover:bg-[var(--color-primary-600)] transition-all hover:shadow-[var(--shadow-glow)] hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        {state === 'submitting' ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
