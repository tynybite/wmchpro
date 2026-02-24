"use client";

import { useState } from "react";
import { Loader2, X, AlertCircle, ShieldAlert } from "lucide-react";
import { clientApi } from "@/lib/api-client";

type InviteUserModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

// Grouped permissions for UI
const PERMISSION_GROUPS = [
  {
    name: 'Applications & Leads',
    items: [
      { id: 'leads:read', label: 'View Leads' },
      { id: 'leads:write', label: 'Manage Leads' },
      { id: 'leads:delete', label: 'Delete Leads' },
      { id: 'applications:read', label: 'View Applications' },
      { id: 'applications:write', label: 'Edit Applications' },
      { id: 'applications:approve', label: 'Approve Applications' },
    ]
  },
  {
    name: 'Users & Roles',
    items: [
      { id: 'students:read', label: 'View Students' },
      { id: 'students:write', label: 'Manage Students' },
      { id: 'faculty:read', label: 'View Faculty' },
      { id: 'faculty:write', label: 'Manage Faculty' },
      { id: 'users:read', label: 'View Admins/Mods' },
      { id: 'users:write', label: 'Manage Admins/Mods' },
    ]
  },
  {
    name: 'Academics & Content',
    items: [
      { id: 'batches:read', label: 'View Batches' },
      { id: 'batches:write', label: 'Manage Batches' },
      { id: 'subjects:read', label: 'View Subjects' },
      { id: 'subjects:write', label: 'Manage Subjects' },
      { id: 'timetable:read', label: 'View Timetable' },
      { id: 'timetable:write', label: 'Manage Timetable' },
      { id: 'news:read', label: 'View News' },
      { id: 'news:write', label: 'Manage News' },
      { id: 'notices:read', label: 'View Notices' },
      { id: 'notices:write', label: 'Manage Notices' },
    ]
  },
  {
    name: 'Exams & Reports',
    items: [
      { id: 'exams:read', label: 'View Exams' },
      { id: 'exams:write', label: 'Manage Exams' },
      { id: 'results:read', label: 'View Results' },
      { id: 'results:write', label: 'Manage Results' },
      { id: 'attendance:read', label: 'View Attendance' },
      { id: 'attendance:write', label: 'Manage Attendance' },
    ]
  },
  {
    name: 'Finance & System',
    items: [
      { id: 'fees:read', label: 'View Fees' },
      { id: 'fees:write', label: 'Manage Fee Structures' },
      { id: 'payments:read', label: 'View Payments' },
      { id: 'coupons:read', label: 'View Coupons' },
      { id: 'coupons:write', label: 'Manage Coupons' },
      { id: 'settings:read', label: 'View Settings' },
      { id: 'settings:write', label: 'Manage Settings' },
    ]
  }
];

export default function InviteUserModal({ isOpen, onClose, onSuccess }: InviteUserModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MODERATOR">("MODERATOR");
  const [customPermissions, setCustomPermissions] = useState<Set<string>>(new Set());

  const togglePermission = (id: string) => {
    setCustomPermissions(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllInGroup = (groupItemIds: string[]) => {
    setCustomPermissions(prev => {
      const next = new Set(prev);
      const allSelected = groupItemIds.every(id => next.has(id));
      groupItemIds.forEach(id => {
        if (allSelected) next.delete(id);
        else next.add(id);
      });
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const result = await clientApi.post('/admin/users', {
        email,
        fullName,
        role,
        customPermissions: role === 'MODERATOR' && customPermissions.size > 0 
          ? Array.from(customPermissions) 
          : undefined
      });

      if (result.success) {
        setEmail("");
        setFullName("");
        setRole("MODERATOR");
        setCustomPermissions(new Set());
        onSuccess();
        onClose();
      } else {
        if ((result as any).errors) {
          setError(Object.values((result as any).errors).flat().join(", "));
        } else {
          setError(result.error || "Failed to invite user");
        }
      }
    } catch {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95 duration-200">
        
        <div className="flex items-center justify-between p-6 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="text-xl font-bold font-serif text-slate-900">Invite Admin User</h2>
            <p className="text-sm text-slate-500 mt-1">They will receive an email with a temporary password.</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form id="invite-form" onSubmit={handleSubmit} className="p-6 overflow-y-auto flex-1 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Full Name</label>
              <input
                required
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                className="w-full h-12 px-4 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none"
                placeholder="Jane Doe"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-700">Email Address</label>
              <input
                required
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full h-12 px-4 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all outline-none"
                placeholder="jane@wadeh.in"
              />
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-semibold text-slate-700">Role</label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setRole("ADMIN")}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  role === 'ADMIN' 
                    ? 'border-indigo-600 bg-indigo-50 ring-4 ring-indigo-500/10' 
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-slate-900 mb-1">Administrator</div>
                <div className="text-xs text-slate-500">Unrestricted access to all modules and settings.</div>
              </button>
              <button
                type="button"
                onClick={() => setRole("MODERATOR")}
                className={`p-4 rounded-xl border-2 text-left transition-all ${
                  role === 'MODERATOR' 
                    ? 'border-emerald-600 bg-emerald-50 ring-4 ring-emerald-500/10' 
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-slate-900 mb-1">Moderator</div>
                <div className="text-xs text-slate-500">Configurable access to specific modules.</div>
              </button>
            </div>
          </div>

          {role === 'MODERATOR' && (
            <div className="space-y-4 pt-4 border-t border-slate-100 animate-in fade-in slide-in-from-top-4">
              <div className="flex items-center gap-2 mb-2">
                <ShieldAlert className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Custom Permissions</h3>
                  <p className="text-xs text-slate-500">Determine exactly what this moderator can do. Empty selection means default moderator access.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {PERMISSION_GROUPS.map(group => (
                  <div key={group.name} className="space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">{group.name}</h4>
                      <button 
                        type="button" 
                        onClick={() => selectAllInGroup(group.items.map(i => i.id))}
                        className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-700 uppercase"
                      >
                        Toggle All
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      {group.items.map(item => (
                        <label key={item.id} className="flex items-center gap-2.5 cursor-pointer group/label">
                          <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                            customPermissions.has(item.id) 
                              ? 'bg-emerald-500 border-emerald-500 text-white' 
                              : 'border-slate-300 group-hover/label:border-emerald-400 bg-white'
                          }`}>
                            {customPermissions.has(item.id) && <X className="w-3 h-3 scale-x-[-1]" style={{ clipPath: 'polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%)' }} />}
                          </div>
                          <span className="text-sm text-slate-600 group-hover/label:text-slate-900 font-medium select-none">
                            {item.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>

        <div className="p-6 border-t border-slate-100 shrink-0 flex items-center justify-end gap-3 bg-slate-50/50 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="invite-form"
            disabled={loading || !email || !fullName}
            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Send Invitation
          </button>
        </div>
      </div>
    </div>
  );
}
