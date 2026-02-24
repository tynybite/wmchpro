import { ShieldCheck, Plus } from 'lucide-react';
import UsersList from './_components/UsersList';

export default function AdminUsersPage() {
  return (
    <div className="p-8 max-w-[1400px] mx-auto space-y-8">
      {/* Header section matching existing admin pages */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-700 shadow-sm border border-indigo-200/50">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h1 className="text-3xl font-bold font-serif tracking-tight text-slate-900">
              Admin Users
            </h1>
          </div>
          <p className="text-slate-500 font-medium">
            Manage administrators and moderators with configurable permissions.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button 
            data-action="invite-user"
            className="h-11 px-5 rounded-xl bg-slate-900 text-white font-semibold text-sm hover:bg-slate-800 shadow-sm transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Invite Admin
          </button>
        </div>
      </div>

      <UsersList />
    </div>
  );
}
