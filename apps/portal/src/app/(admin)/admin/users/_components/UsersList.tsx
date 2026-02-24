"use client";

import { useState, useEffect } from "react";
import { UserPlus, Loader2, Shield, CheckCircle2, AlertCircle, Edit, KeyRound, Trash2 } from "lucide-react";
import { Badge } from "@wmchpro/ui";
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

interface Props {
  initialUsers: AdminUser[];
  initialTotalCount: number;
}

export default function UsersList({ initialUsers, initialTotalCount }: Props) {
  const [users, setUsers] = useState<AdminUser[]>(initialUsers || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    const handleInviteClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-action="invite-user"]')) {
        setIsInviteOpen(true);
      }
    };
    document.addEventListener('click', handleInviteClick);
    return () => document.removeEventListener('click', handleInviteClick);
  }, []);

  const fetchUsers = async (targetPage: number = 1) => {
    setLoading(true);
    try {
      const result = await clientApi.getPaginated<AdminUser>(`/admin/users?page=${targetPage}&limit=50`);
      if (result.success && result.data) {
        setUsers(result.data);
        setPage(targetPage);
        if (result.pagination?.total !== undefined) {
          setTotalCount(result.pagination.total);
        }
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
      <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
    </div>
  );

  if (error) return (
    <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3 border border-red-200 text-sm">
      <AlertCircle className="w-5 h-5 shrink-0" />
      <span className="font-medium">{error}</span>
    </div>
  );

  return (
    <>
      {actionSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl flex items-center gap-2 mb-4 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span className="font-medium">{actionSuccess}</span>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm mb-6">
        <p className="text-sm text-muted">
          {users.length} user{users.length !== 1 ? 's' : ''} total
        </p>
        <button
          onClick={() => setIsInviteOpen(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-primary-600 text-white hover:bg-primary-700 transition-colors"
        >
          <UserPlus className="w-4 h-4" /> Invite Admin
        </button>
      </div>

      {/* Table */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-2/50 border-b border-border">
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">User</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Role & Access</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Security</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-surface-2/50 transition-colors group">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center shrink-0 text-primary-700 font-bold">
                        {user.profile?.fullName?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{user.profile?.fullName || 'No Name'}</p>
                        <p className="text-xs text-muted">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1 items-start">
                      <Badge variant={user.role === 'ADMIN' ? 'default' : 'success'}>
                        {user.role}
                      </Badge>
                      {user.role === 'MODERATOR' && (
                        <span className="text-xs text-muted">
                          {user.customPermissions 
                            ? `${user.customPermissions.length} custom permissions` 
                            : 'Default moderator access'}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Shield className={`w-4 h-4 ${user.twoFactorAppEnabled ? 'text-success' : 'text-warning'}`} />
                      <span className="text-xs font-medium text-foreground">
                        {user.twoFactorAppEnabled ? '2FA Active' : '2FA Pending'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge variant={user.isActive ? 'success' : 'secondary'}>
                      {user.isActive ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button 
                        onClick={() => setEditUser(user)}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-amber-600 hover:bg-amber-50 transition-colors"
                        title="Edit Roles & Permissions"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => resetPassword(user.id)}
                        disabled={actionLoading === user.id}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors disabled:opacity-50"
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
                  <td colSpan={5} className="py-20 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <div className="w-12 h-12 bg-surface-2 rounded-full flex items-center justify-center mb-3">
                        <Shield className="w-6 h-6 text-muted" />
                      </div>
                      <p className="text-sm font-medium text-foreground">No users found</p>
                      <p className="text-xs text-muted mt-1">Invite an admin or moderator to get started.</p>
                    </div>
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
            fetchUsers(page);
          }} 
        />
      )}

      {/* Pagination */}
      {totalCount > 50 && (
        <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-4 rounded-xl shadow-sm border">
          <span className="text-xs text-muted font-medium">
            Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount} users
          </span>
          <div className="flex items-center gap-1.5">
              <button
                onClick={() => fetchUsers(page - 1)}
                disabled={page === 1}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
              >
                Prev
              </button>
              <button
                onClick={() => fetchUsers(page + 1)}
                disabled={page >= Math.ceil(totalCount / 50)}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
              >
                Next
              </button>
          </div>
        </div>
      )}
    </>
  );
}
