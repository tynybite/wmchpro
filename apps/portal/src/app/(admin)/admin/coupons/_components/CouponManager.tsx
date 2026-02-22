'use client';

import React, { useState, useMemo } from 'react';
import { clientApi } from '@/lib/api-client';
import { Search, Filter, Plus, Edit, Trash2, IndianRupee, Tag, Loader2, Calendar } from 'lucide-react';
import { toast } from 'react-hot-toast';

interface Coupon {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  active: boolean;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
}

interface Props {
  initialCoupons: Coupon[];
  initialFee: number;
}

export default function CouponManager({ initialCoupons, initialFee }: Props) {
  const [coupons, setCoupons] = useState<Coupon[]>(initialCoupons);
  const [applicationFee, setApplicationFee] = useState<number>(initialFee);
  
  // States for search and filter
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form states
  const [formData, setFormData] = useState({
    code: '',
    discountType: 'FIXED' as 'FIXED' | 'PERCENTAGE',
    discountValue: '',
    active: true,
    maxUses: '',
    expiresAt: '',
  });

  const filteredCoupons = useMemo(() => {
    return coupons.filter(c => {
      const matchesSearch = c.code.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === 'all' 
        ? true 
        : statusFilter === 'active' ? c.active : !c.active;
      
      return matchesSearch && matchesStatus;
    });
  }, [coupons, search, statusFilter]);

  const handleUpdateFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const res = await clientApi.post<{ fee: number }>('/admin/coupons/fee', { fee: applicationFee });
      if (res.success) {
        toast.success('Application fee updated');
      } else {
        toast.error('Failed to update fee');
      }
    } catch (err) {
      toast.error('An error occurred');
    } finally {
      setIsSaving(false);
    }
  };

  const openCreateModal = () => {
    setSelectedCoupon(null);
    setFormData({
      code: '',
      discountType: 'FIXED',
      discountValue: '',
      active: true,
      maxUses: '',
      expiresAt: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (coupon: Coupon) => {
    setSelectedCoupon(coupon);
    setFormData({
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue.toString(),
      active: coupon.active,
      maxUses: coupon.maxUses ? coupon.maxUses.toString() : '',
      expiresAt: coupon.expiresAt ? new Date(coupon.expiresAt).toISOString().split('T')[0] : '',
    });
    setIsModalOpen(true);
  };

  const openDeleteModal = (coupon: Coupon) => {
    setSelectedCoupon(coupon);
    setIsDeleteOpen(true);
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code || !formData.discountValue) return;
    
    setIsSaving(true);
    try {
      const payload = {
        code: formData.code.toUpperCase().trim(),
        discountType: formData.discountType,
        discountValue: Number(formData.discountValue),
        active: formData.active,
        maxUses: formData.maxUses ? Number(formData.maxUses) : null,
        expiresAt: formData.expiresAt || null,
      };

      // Use PUT for update, POST for create (server-side distinction)
      const res = selectedCoupon
        ? await clientApi.put<Coupon>(`/admin/coupons/${selectedCoupon.code}`, payload)
        : await clientApi.post<Coupon>('/admin/coupons', payload);
      
      if (res.success && res.data) {
        toast.success(selectedCoupon ? 'Coupon updated' : 'Coupon created');
        
        // Update local state
        if (selectedCoupon) {
          setCoupons(prev => prev.map(c => c.code === res.data!.code ? res.data! : c));
        } else {
          setCoupons(prev => [res.data!, ...prev]);
        }
        setIsModalOpen(false);
      } else {
        toast.error(res.error || 'Failed to save coupon');
      }
    } catch (err) {
      toast.error('Failed to communicate with API');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCoupon = async () => {
    if (!selectedCoupon) return;
    setIsSaving(true);
    try {
      const res = await clientApi.delete(`/admin/coupons/${selectedCoupon.code}`);
      
      if (res.success) {
        toast.success('Coupon deleted');
        setCoupons(prev => prev.filter(c => c.code !== selectedCoupon.code));
        setIsDeleteOpen(false);
      } else {
        toast.error(res.error || 'Failed to delete coupon');
      }
    } catch (err) {
      toast.error('An error occurred');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl">
      
      {/* Application Fee Section */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="px-6 py-4 bg-surface-2/50 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
              <IndianRupee className="w-5 h-5 text-emerald-600" />
              Application Fee
            </h3>
            <p className="text-sm text-muted mt-1">Set the default processing fee for admissions.</p>
          </div>
        </div>
        <div className="p-6">
          <form onSubmit={handleUpdateFee} className="flex items-center gap-4 max-w-md">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-muted sm:text-sm">₹</span>
              </div>
              <input
                type="number"
                min="0"
                required
                value={applicationFee}
                onChange={(e) => setApplicationFee(Number(e.target.value))}
                className="block w-full pl-8 pr-3 py-2 border border-border rounded-lg focus:ring-foreground focus:border-foreground sm:text-sm"
                placeholder="500"
              />
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg shadow-sm text-background bg-foreground hover:bg-foreground/80 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Update Fee'}
            </button>
          </form>
        </div>
      </div>

      {/* Coupons List Section */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Tag className="w-5 h-5 text-foreground" />
              Discount Coupons
            </h2>
            <p className="text-sm text-muted">Create promos and manage their limits.</p>
          </div>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center justify-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg shadow-sm text-background bg-foreground hover:bg-foreground/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-900"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create Coupon
          </button>
        </div>

        <div className="bg-surface rounded-xl shadow-sm border border-border overflow-hidden">
          
          {/* Filters */}
          <div className="p-4 border-b border-border bg-surface-2/50 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-sm">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-muted" />
              </div>
              <input
                type="text"
                placeholder="Search codes..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block w-full pl-9 pr-3 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="block w-full pl-3 pr-8 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground bg-surface"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-surface-2">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Code</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Discount</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Usage limit</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Expires On</th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Status</th>
                  <th scope="col" className="relative px-6 py-3"><span className="sr-only">Edit</span></th>
                </tr>
              </thead>
              <tbody className="bg-surface divide-y divide-gray-200">
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-muted">
                      <Tag className="mx-auto h-12 w-12 text-muted mb-3" />
                      <p className="text-sm font-medium text-foreground">No coupons found</p>
                      <p className="text-sm mt-1">Try changing your search terms or create a new one.</p>
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon) => (
                    <tr key={coupon.code} className="hover:bg-surface-2/80 transition-colors group">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded bg-surface-2 font-mono text-sm font-semibold text-foreground uppercase tracking-wider">
                          {coupon.code}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-muted">
                        <span className="inline-flex items-center gap-1 font-medium text-foreground bg-surface-2 px-2 py-0.5 rounded text-xs">
                          {coupon.discountType === 'PERCENTAGE' 
                            ? `${coupon.discountValue}%` 
                            : `₹${coupon.discountValue}`}
                           <span className="text-foreground font-normal"> OFF</span>
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1 w-32">
                          <div className="flex justify-between text-xs text-muted">
                            <span>{coupon.usedCount} used</span>
                            <span>{coupon.maxUses ? `${coupon.maxUses} total` : '∞'}</span>
                          </div>
                          <div className="w-full h-1.5 bg-surface-2 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all ${
                                coupon.maxUses && coupon.usedCount >= coupon.maxUses 
                                  ? 'bg-red-500' 
                                  : 'bg-emerald-500'
                              }`} 
                              style={{ width: `${coupon.maxUses ? Math.min((coupon.usedCount / coupon.maxUses) * 100, 100) : 0}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-muted">
                        {coupon.expiresAt ? (
                          <span className="flex items-center gap-1.5 text-foreground">
                            <Calendar className="w-3.5 h-3.5 text-muted" />
                            {new Date(coupon.expiresAt).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="text-muted italic">Never</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          coupon.active 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${coupon.active ? 'bg-green-500' : 'bg-red-500'}`}></span>
                          {coupon.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={() => openEditModal(coupon)}
                            className="text-foreground hover:text-foreground bg-surface-2 p-1.5 rounded-md hover:bg-surface-2"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => openDeleteModal(coupon)}
                            className="text-red-600 hover:text-red-900 bg-red-50 p-1.5 rounded-md hover:bg-red-100"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-foreground/50 backdrop-blur-sm transition-opacity" onClick={() => setIsModalOpen(false)} />
          <div className="bg-surface rounded-xl shadow-2xl z-10 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-lg font-semibold text-foreground">
                {selectedCoupon ? 'Edit Coupon' : 'Create New Coupon'}
              </h3>
            </div>
            
            <form onSubmit={handleSaveCoupon} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Coupon Code</label>
                <input
                  type="text"
                  required
                  readOnly={!!selectedCoupon}   // Don't allow changing code of existing coupon to avoid PK conflict
                  value={formData.code}
                  onChange={(e) => setFormData({...formData, code: e.target.value.toUpperCase()})}
                  className={`w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground font-mono uppercase ${selectedCoupon ? 'bg-surface-2 text-muted cursor-not-allowed' : ''}`}
                  placeholder="e.g. SUMMER2026"
                />
                {selectedCoupon && <p className="text-xs text-muted mt-1">Code cannot be changed after creation.</p>}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Discount Type</label>
                  <select
                    value={formData.discountType}
                    onChange={(e) => setFormData({...formData, discountType: e.target.value as any})}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground bg-surface"
                  >
                    <option value="FIXED">Fixed (₹)</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Discount Value</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.discountValue}
                    onChange={(e) => setFormData({...formData, discountValue: e.target.value})}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground"
                    placeholder={formData.discountType === 'PERCENTAGE' ? "e.g. 50" : "e.g. 500"}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Max Uses (Optional)</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.maxUses}
                    onChange={(e) => setFormData({...formData, maxUses: e.target.value})}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground"
                    placeholder="Unlimited"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Expires On (Optional)</label>
                  <input
                    type="date"
                    value={formData.expiresAt}
                    onChange={(e) => setFormData({...formData, expiresAt: e.target.value})}
                    className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-foreground focus:border-foreground"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 pb-2">
                <input
                  type="checkbox"
                  id="couponActive"
                  checked={formData.active}
                  onChange={(e) => setFormData({...formData, active: e.target.checked})}
                  className="h-4 w-4 text-foreground focus:ring-foreground border-border rounded"
                />
                <label htmlFor="couponActive" className="block text-sm font-medium text-foreground">
                  Mark as Active
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-surface border border-border rounded-lg hover:bg-surface-2 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-background bg-foreground border border-transparent rounded-lg hover:bg-foreground/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-foreground inline-flex items-center"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  {selectedCoupon ? 'Save Changes' : 'Create Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {isDeleteOpen && selectedCoupon && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-foreground/50 backdrop-blur-sm transition-opacity" onClick={() => setIsDeleteOpen(false)} />
          <div className="bg-surface rounded-xl shadow-2xl z-10 w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 text-center">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-foreground mb-2">Delete Coupon?</h3>
              <p className="text-sm text-muted mb-6">
                Are you sure you want to delete the <span className="font-semibold text-foreground">{selectedCoupon.code}</span> coupon? This action cannot be undone.
              </p>
              
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsDeleteOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-surface border border-border rounded-lg hover:bg-surface-2 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteCoupon}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 inline-flex items-center"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Delete Confirm
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
