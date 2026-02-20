import { api, getServerToken } from '@/lib/api-client';
import CouponManager from './_components/CouponManager';

export const metadata = {
  title: 'Coupons | WMCH Portal',
};

export default async function CouponsPage() {
  const token = await getServerToken();
  const res = await api.get<{ coupons: any[]; applicationFee: number }>('/admin/coupons', { token });

  const initialCoupons = res.success && res.data ? res.data.coupons : [];
  const initialFee = res.success && res.data ? res.data.applicationFee : 500;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Coupon Management</h1>
        <p className="text-gray-500">Manage discount codes and application fees.</p>
      </div>

      <CouponManager initialCoupons={initialCoupons} initialFee={initialFee} />
    </div>
  );
}
