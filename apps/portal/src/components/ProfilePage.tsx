'use client';

import { useEffect, useState, useRef } from 'react';
import Image from 'next/image';
import {
  User, Mail, Phone, Shield, Camera,
  Pencil, Save, X, CheckCircle, Loader2, ShieldCheck
} from 'lucide-react';
import { SecurityManager } from './SecurityManager';

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface ProfileData {
  id: string;
  email: string;
  role: string;
  emailVerified: boolean;
  profile: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    phone: string | null;
  } | null;
}

const ROLE_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  ADMIN:     { label: 'Administrator', color: 'text-rose-700',    bg: 'bg-rose-50 border-rose-200' },
  MODERATOR: { label: 'Moderator',     color: 'text-amber-700',   bg: 'bg-amber-50 border-amber-200' },
  TEACHER:   { label: 'Faculty',       color: 'text-sky-700',     bg: 'bg-sky-50 border-sky-200' },
  STUDENT:   { label: 'Student',       color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
};

export default function ProfilePage() {
  const [user, setUser] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [security, setSecurity] = useState<any>(null);

  // Editable fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/v1/auth/me').then((r) => r.json()),
      fetch('/api/v1/profile/security').then((r) => r.json()),
    ])
      .then(([meRes, secRes]) => {
        if (meRes.success) {
          setUser(meRes.data);
          setFullName(meRes.data.profile?.fullName || '');
          setPhone(meRes.data.profile?.phone || '');
        }
        if (secRes.success && secRes.data) {
          setSecurity(secRes.data);
        } else {
          setSecurity({ appConfigured: false, emailConfigured: false });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleEdit = () => {
    setEditing(true);
    setTimeout(() => nameRef.current?.focus(), 50);
  };

  const handleCancel = () => {
    setEditing(false);
    setFullName(user?.profile?.fullName || '');
    setPhone(user?.profile?.phone || '');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/v1/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName, phone: phone || undefined }),
      });
      const data = await res.json();
      if (data.success) {
        setUser((prev) => prev ? {
          ...prev,
          profile: prev.profile ? { ...prev.profile, fullName: data.data.fullName, phone: data.data.phone } : prev.profile,
        } : prev);
        setEditing(false);
        setToast('Profile updated successfully');
        setTimeout(() => setToast(null), 3000);
      }
    } catch { /* ignore */ }
    setSaving(false);
  };

  const roleInfo = ROLE_LABELS[user?.role || ''] || ROLE_LABELS.STUDENT;
  const initials = (user?.profile?.fullName || 'U').split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('avatar', file);

    try {
      const res = await fetch('/api/v1/auth/me/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (data.success && data.data.avatarUrl) {
        setUser((prev) => prev ? {
          ...prev,
          profile: prev.profile ? { ...prev.profile, avatarUrl: data.data.avatarUrl } : prev.profile,
        } : prev);
        setToast('Profile picture updated!');
        setTimeout(() => setToast(null), 3000);
      } else {
         setToast(data.error || 'Failed to upload image');
         setTimeout(() => setToast(null), 3000);
      }
    } catch {
       setToast('Failed to upload image');
       setTimeout(() => setToast(null), 3000);
    } finally {
      setUploadingAvatar(false);
      // reset file input
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  if (loading) {
    return (
      <div className="w-full space-y-6">
        <div className="h-8 w-40 bg-surface-2 rounded animate-pulse" />
        <div className="h-64 bg-surface-2 rounded-2xl animate-pulse" />
        <div className="h-48 bg-surface-2 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="w-full text-center py-20">
        <p className="text-muted">Could not load profile.</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto space-y-8">
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium animate-in slide-in-from-right">
          <CheckCircle className="h-4 w-4" /> {toast}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-3xl font-display font-bold text-foreground">My Profile</h1>
        <p className="text-muted text-sm mt-2">Manage your personal information and security settings.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column: Profile Info (2/3 width) */}
        <div className="lg:col-span-2 space-y-8">
          {/* Profile Card */}
          <div className="relative bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
            {/* Banner - Elegant Muted */}
            <div className="h-36 relative border-b border-border bg-gradient-to-br from-primary-900 via-primary-800 to-teal-900 overflow-hidden flex flex-col justify-center px-8 sm:px-12">
              {/* Pattern to represent College / Medical facility */}
              <div className="absolute inset-0 opacity-10 bg-[linear-gradient(rgba(255,255,255,0.2)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.2)_1px,transparent_1px)] bg-[size:16px_16px] pointer-events-none" />
              <div className="absolute right-0 bottom-0 opacity-15 blur-2xl w-80 h-80 bg-teal-400 rounded-full translate-x-1/3 translate-y-1/3 pointer-events-none" />
              <div className="absolute left-8 top-1/2 -translate-y-1/2 opacity-20 pointer-events-none">
                <Shield className="w-24 h-24 text-white" />
              </div>

              {/* Cover Photo Branding Text */}
              <div className="relative z-10 hidden sm:block ml-28">
                 <h2 className="text-xl md:text-2xl font-bold text-white/95 font-display tracking-tight drop-shadow">
                   Wadeh Medical College <span className="font-light opacity-80">&amp;</span> Hospital
                 </h2>
                 <p className="text-primary-100/80 text-xs tracking-[0.2em] uppercase font-semibold mt-1.5">
                   {user.role === 'TEACHER' ? 'Faculty Portal' : user.role === 'STUDENT' ? 'Student Portal' : 'Administration Portal'}
                 </p>
              </div>
            </div>

            {/* Avatar + Info */}
            <div className="px-8 pb-8">
              <div className="flex flex-col sm:flex-row items-start sm:items-end gap-5">
                {/* Avatar */}
                <div className="relative group shrink-0 -mt-16">
                  <div className="w-28 h-28 rounded-2xl border-4 border-surface shadow-sm bg-primary-50 flex items-center justify-center overflow-hidden">
                    {uploadingAvatar ? (
                       <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
                    ) : user.profile?.avatarUrl ? (
                      <img src={user.profile.avatarUrl.startsWith('/api/') ? user.profile.avatarUrl : `${API_URL}${user.profile.avatarUrl}`} alt={user.profile.fullName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-3xl font-bold text-primary-600 font-display">{initials}</span>
                    )}
                  </div>
                  <input type="file" ref={fileInputRef} className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleAvatarUpload} />
                  <button onClick={() => fileInputRef.current?.click()} className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-surface shadow border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-muted hover:text-foreground">
                    <Camera className="h-4 w-4" />
                  </button>
                </div>

                {/* Name + Role */}
                <div className="flex-1 pb-1">
                  <h2 className="text-2xl font-bold text-foreground font-display">{user.profile?.fullName || 'User'}</h2>
                  <div className="flex items-center gap-2 mt-2">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md border ${roleInfo.bg} ${roleInfo.color}`}>
                      <Shield className="h-3.5 w-3.5" />
                      {roleInfo.label}
                    </span>
                  </div>
                </div>

                {/* Edit Button */}
                {!editing && (
                  <button
                    onClick={handleEdit}
                    className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-foreground bg-surface hover:bg-surface-2 border border-border rounded-xl transition-colors cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" /> Edit Profile
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Details Card */}
          <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
            <div className="px-8 py-5 border-b border-border bg-surface-2/30">
              <h3 className="text-base font-semibold text-foreground">Personal Details</h3>
            </div>
            <div className="divide-y divide-border">
              {/* Full Name */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between px-8 py-5 gap-4">
                <div className="flex items-center gap-3 w-1/3 shrink-0">
                  <User className="h-4 w-4 text-muted" />
                  <p className="text-sm font-medium text-muted">Full Name</p>
                </div>
                <div className="flex-1 w-full relative">
                  {editing ? (
                    <input
                      ref={nameRef}
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full text-sm text-foreground font-medium bg-surface-2 border border-border focus:border-primary-500 rounded-lg px-3 py-2 outline-none transition-colors"
                    />
                  ) : (
                    <p className="text-sm font-medium text-foreground">{user.profile?.fullName || '—'}</p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between px-8 py-5 gap-4">
                <div className="flex items-center gap-3 w-1/3 shrink-0">
                  <Mail className="h-4 w-4 text-muted" />
                  <p className="text-sm font-medium text-muted">Email Address</p>
                </div>
                <div className="flex-1 flex items-center gap-3 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
                  {user.emailVerified && (
                    <span className="shrink-0 flex items-center gap-1 text-xs font-semibold text-success bg-success/10 px-2.5 py-1 rounded-md">
                      <CheckCircle className="h-3.5 w-3.5" /> Verified
                    </span>
                  )}
                </div>
              </div>

              {/* Phone */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between px-8 py-5 gap-4">
                <div className="flex items-center gap-3 w-1/3 shrink-0">
                  <Phone className="h-4 w-4 text-muted" />
                  <p className="text-sm font-medium text-muted">Phone Number</p>
                </div>
                <div className="flex-1 w-full relative">
                  {editing ? (
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Add phone number"
                      className="w-full text-sm text-foreground font-medium bg-surface-2 border border-border focus:border-primary-500 rounded-lg px-3 py-2 outline-none transition-colors"
                    />
                  ) : (
                    <p className="text-sm font-medium text-foreground">{user.profile?.phone || '—'}</p>
                  )}
                </div>
              </div>
            </div>
            
            {/* Save/Cancel Bar */}
            {editing && (
              <div className="flex items-center justify-end gap-3 border-t border-border bg-surface-2/30 px-8 py-5">
                <button
                  onClick={handleCancel}
                  className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground hover:bg-surface-2 border border-transparent hover:border-border transition-colors rounded-xl cursor-pointer"
                >
                  <X className="h-4 w-4" /> Cancel
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || !fullName.trim()}
                  className="flex items-center gap-2 px-6 py-2.5 bg-primary-600 text-white rounded-xl text-sm font-medium hover:bg-primary-700 disabled:opacity-50 transition-all cursor-pointer shadow-sm"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Security (1/3 width) */}
        <div className="lg:col-span-1 space-y-8">
          <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-5 border-b border-border bg-surface-2/30">
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary-500" /> Security
              </h3>
            </div>
            <div className="p-6">
              <p className="text-muted text-sm mb-6 leading-relaxed">
                Add an extra layer of security to your account with two-step verification.
              </p>
              {security ? (
                <SecurityManager initialData={security} />
              ) : (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-muted" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
