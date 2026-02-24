"use client";

import { useState, useEffect } from "react";
import { UserPlus, Loader2, Shield, CheckCircle2, AlertCircle, Edit, KeyRound } from "lucide-react";
import { clientApi } from "@/lib/api-client";
import InviteUserModal from "./InviteUserModal";
import EditUserModal from "./EditUserModal";

type UserProfile = {
  fullName: string;
  phone: string | null;
};

type AdminUser = {
  id: string;
  email: string;
  role: "ADMIN" | "MODERATOR";
  isActive: boolean;
  twoFactorAppEnabled: boolean;
  customPermissions: string[] | null;
  createdAt: string;
  profile: UserProfile | null;
};

export default function UsersList() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal states
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  
  // Action state
  const [actionLoading, setActionLoading] = useState<string | null>(null); // userId of action
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();

    // Listen for custom event from header button
    const handleInviteClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-action="invite-user"]')) {
        setIsInviteOpen(true);
      }
    };
    document.addEventListener('click', handleInviteClick);
    return () => document.removeEventListener('click', handleInviteClick);
  }, []);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const result = await clientApi.get<AdminUser[]>('/admin/users');
      if (result.success && result.data) {
        setUsers(result.data);
      } else {
        setError(result.error || "Failed to fetch users");
      }
    } catch {
      setError("Failed to fetch users");
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (userId: string) => {
    if (!confirm("Are you sure you want to reset this user's password? A new temporary password will be emailed to them.")) return;
    
    setActionLoading(userId);
    try {
      const result = await clientApi.post(`/admin/users/${userId}/reset-password`);
      if (result.success) {
        setActionSuccess("Password reset email sent.");
        setTimeout(() => setActionSuccess(null), 3000);
      } else {
        alert(result.error || "Failed to reset password");
      }
    } catch {
      alert("An error occurred");
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return (
    <div className="flex justify-center items-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
    </div>
  );

  if (error) return (
    <div className="bg-red-50 text-red-600 p-6 rounded-2xl flex items-center gap-3">
      <AlertCircle className="w-5 h-5 shrink-0" />
      <span className="font-medium">{error}</span>
    </div>
  );

  return (
    <>
      {actionSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl flex items-center gap-2 mb-4 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="font-medium text-sm">{actionSuccess}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/50 border-b border-slate-200">
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Role & Access</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Security</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-slate-500 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200/50">
                        <span className="text-sm font-bold text-slate-600">
                          {user.profile?.fullName?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{user.profile?.fullName || 'No Name'}</p>
                        <p className="text-[13px] text-slate-500 mt-0.5">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-1.5 items-start">
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold tracking-wide uppercase ${
                        user.role === 'ADMIN' 
                          ? 'bg-indigo-100 text-indigo-700' 
                          : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {user.role}
                      </span>
                      {user.role === 'MODERATOR' && (
                        <span className="text-[11px] text-slate-500 font-medium">
                          {user.customPermissions 
                            ? `${user.customPermissions.length} custom permissions` 
                            : 'Default moderator access'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Shield className={`w-4 h-4 ${user.twoFactorAppEnabled ? 'text-emerald-500' : 'text-amber-500'}`} />
                      <span className="text-xs font-medium text-slate-600">
                        {user.twoFactorAppEnabled ? '2FA Active' : '2FA Pending'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                     <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                        user.isActive 
                          ? 'bg-emerald-50 text-emerald-700' 
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        <div className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {user.isActive ? 'Active' : 'Disabled'}
                      </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => setEditUser(user)}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Edit Roles & Permissions"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => resetPassword(user.id)}
                        disabled={actionLoading === user.id}
                        className="p-2 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors disabled:opacity-50"
                        title="Reset Password"
                      >
                        {actionLoading === user.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              
              {users.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center">
                    <Shield className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 font-medium">No users found</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <InviteUserModal 
        isOpen={isInviteOpen} 
        onClose={() => setIsInviteOpen(false)} 
        onSuccess={fetchUsers} 
      />
      
      {editUser && (
        <EditUserModal 
          user={editUser} 
          onClose={() => setEditUser(null)} 
          onSuccess={() => {
            setEditUser(null);
            fetchUsers();
          }} 
        />
      )}
    </>
  );
}
