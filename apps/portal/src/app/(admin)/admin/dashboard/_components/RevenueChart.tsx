'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@wmchpro/ui';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from 'recharts';

interface RevenueData {
  month: string;
  revenue: number;
}

const chartConfig = {
  revenue: {
    label: 'Revenue (₹)',
    color: 'hsl(var(--primary))',
  },
} satisfies ChartConfig;

export function RevenueChart() {
  const [data, setData] = useState<RevenueData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const res = await clientApi.get('/admin/dashboard/analytics/revenue');
      if (res.success && res.data) {
        setData(res.data as RevenueData[]);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  if (loading) {
    return (
      <div className="h-[350px] flex items-center justify-center bg-surface border border-border rounded-xl">
        <div className="h-6 w-6 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="h-[350px] flex items-center justify-center bg-surface border border-border rounded-xl text-muted text-sm">
        No recent revenue data
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[350px] bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="mb-4 shrink-0">
        <h3 className="font-display font-semibold text-lg">Revenue Trends</h3>
        <p className="text-sm text-muted">Income generated over the last 6 months</p>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <ChartContainer config={chartConfig} className="h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="fillRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.8} />
                  <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0.1} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis 
                dataKey="month" 
                tickLine={false} 
                axisLine={false} 
                tickMargin={12}
                className="text-xs font-medium fill-muted"
                fontSize={12}
              />
              <YAxis 
                axisLine={false}
                tickLine={false}
                tickMargin={12}
                tickFormatter={(value) => `₹${value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}`}
                className="text-xs font-medium fill-muted"
                fontSize={12}
                width={50}
              />
              <ChartTooltip 
                cursor={{ stroke: 'rgba(0,0,0,0.1)', strokeWidth: 1, strokeDasharray: '3 3' }}
                content={<ChartTooltipContent indicator="line" />}
              />
              <Area 
                dataKey="revenue" 
                type="monotone"
                fill="url(#fillRevenue)"
                fillOpacity={0.4}
                stroke="var(--color-revenue)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
