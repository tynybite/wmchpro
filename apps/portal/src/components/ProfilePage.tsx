'use client';

import { useEffect, useState, useRef } from 'react';
import {
  User, Mail, Phone, Shield, Camera,
  Pencil, Save, X, CheckCircle, Loader2, ShieldCheck
} from 'lucide-react';
import { SecurityManager } from './SecurityManager';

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

  const nameRef = useRef<HTMLInputElement>(null);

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

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="h-8 w-40 bg-surface-2 rounded animate-pulse" />
        <div className="h-64 bg-surface-2 rounded-2xl animate-pulse" />
        <div className="h-48 bg-surface-2 rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto text-center py-20">
        <p className="text-muted">Could not load profile.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium animate-in slide-in-from-right">
          <CheckCircle className="h-4 w-4" /> {toast}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">My Profile</h1>
        <p className="text-muted text-sm mt-1">Manage your personal information.</p>
      </div>

      {/* Profile Card */}
      <div className="relative bg-surface border border-border rounded-2xl overflow-hidden">
        {/* Banner */}
        <div className="h-28 bg-gradient-to-br from-primary-500 via-primary-400 to-teal-400 relative">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.12),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,0.08),transparent_60%)]" />
        </div>

        {/* Avatar + Info */}
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-12">
            {/* Avatar */}
            <div className="relative group">
              <div className="w-24 h-24 rounded-2xl border-4 border-white shadow-lg bg-gradient-to-br from-primary-100 to-primary-200 flex items-center justify-center overflow-hidden">
                {user.profile?.avatarUrl ? (
                  <img src={user.profile.avatarUrl} alt={user.profile.fullName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-2xl font-bold text-primary-600 font-display">{initials}</span>
                )}
              </div>
              <button className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-surface shadow-md border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                <Camera className="h-3.5 w-3.5 text-muted" />
              </button>
            </div>

            {/* Name + Role */}
            <div className="flex-1 pb-1">
              <h2 className="text-xl font-bold text-foreground font-display">{user.profile?.fullName || 'User'}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border ${roleInfo.bg} ${roleInfo.color}`}>
                  <Shield className="h-3 w-3" />
                  {roleInfo.label}
                </span>
              </div>
            </div>

            {/* Edit Button */}
            {!editing && (
              <button
                onClick={handleEdit}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-primary-600 bg-primary-50 hover:bg-primary-100 rounded-xl transition-colors cursor-pointer"
              >
                <Pencil className="h-4 w-4" /> Edit Profile
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Details Card */}
      <div className="bg-surface border border-border rounded-2xl divide-y divide-border">
        {/* Full Name */}
        <div className="flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0">
              <User className="h-5 w-5 text-muted" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted uppercase tracking-wider">Full Name</p>
              {editing ? (
                <input
                  ref={nameRef}
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full text-sm text-foreground font-medium bg-transparent border-b-2 border-primary-300 focus:border-primary-500 outline-none pb-0.5 transition-colors"
                />
              ) : (
                <p className="text-sm font-medium text-foreground truncate">{user.profile?.fullName || '—'}</p>
              )}
            </div>
          </div>
        </div>

        {/* Email */}
        <div className="flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0">
              <Mail className="h-5 w-5 text-muted" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted uppercase tracking-wider">Email</p>
              <p className="text-sm font-medium text-foreground truncate">{user.email}</p>
            </div>
          </div>
          {user.emailVerified && (
            <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-lg">
              <CheckCircle className="h-3 w-3" /> Verified
            </span>
          )}
        </div>

        {/* Phone */}
        <div className="flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0">
              <Phone className="h-5 w-5 text-muted" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted uppercase tracking-wider">Phone</p>
              {editing ? (
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Add phone number"
                  className="mt-1 w-full text-sm text-foreground font-medium bg-transparent border-b-2 border-primary-300 focus:border-primary-500 outline-none pb-0.5 transition-colors"
                />
              ) : (
                <p className="text-sm font-medium text-foreground">{user.profile?.phone || '—'}</p>
              )}
            </div>
          </div>
        </div>

        {/* Role */}
        <div className="flex items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center shrink-0">
              <Shield className="h-5 w-5 text-muted" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted uppercase tracking-wider">Role</p>
              <p className="text-sm font-medium text-foreground">{roleInfo.label}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Save/Cancel Bar */}
      {editing && (
        <div className="flex items-center justify-end gap-3 bg-surface border border-border rounded-2xl px-6 py-4">
          <button
            onClick={handleCancel}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground transition-colors rounded-xl cursor-pointer"
          >
            <X className="h-4 w-4" /> Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !fullName.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-primary-500 text-white rounded-xl text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-all cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
      {/* Security Section */}
      <div className="bg-surface border border-border rounded-2xl overflow-hidden p-6 md:p-8 space-y-6">
        <div>
          <h2 className="text-xl font-display font-bold text-foreground">Security & 2-Step Verification</h2>
          <p className="text-muted text-sm mt-1">Manage your two-step verification methods for extra security.</p>
        </div>
        {security && <SecurityManager initialData={security} />}
      </div>
    </div>
  );
}
