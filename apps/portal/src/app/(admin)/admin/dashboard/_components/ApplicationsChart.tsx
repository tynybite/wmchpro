'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@wmchpro/ui';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from 'recharts';

interface AppData {
  status: string;
  count: number;
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: '#94a3b8',
  SUBMITTED: '#3b82f6',
  UNDER_REVIEW: '#eab308',
  APPROVED: '#22c55e',
  REJECTED: '#ef4444',
};

export function ApplicationsChart() {
  const [data, setData] = useState<AppData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const res = await clientApi.get('/admin/dashboard/analytics/applications');
      if (res.success && res.data) {
        setData((res.data as AppData[]).filter((d: AppData) => d.count > 0));
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const chartConfig = data.reduce((acc, curr) => {
    acc[curr.status.toLowerCase()] = {
      label: curr.status.charAt(0) + curr.status.slice(1).toLowerCase().replace('_', ' '),
      color: STATUS_COLORS[curr.status] || '#94a3b8',
    };
    return acc;
  }, {} as ChartConfig);

  const chartData = data.map(item => ({
    ...item,
    fill: STATUS_COLORS[item.status] || '#94a3b8',
    name: item.status.charAt(0) + item.status.slice(1).toLowerCase().replace('_', ' ')
  }));

  if (loading) {
    return (
      <div className="h-[350px] flex items-center justify-center bg-surface border border-border rounded-xl">
        <div className="h-6 w-6 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="h-[350px] flex items-center justify-center bg-surface border border-border rounded-xl text-muted text-sm">
        No application data
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[350px] bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="mb-4 shrink-0">
        <h3 className="font-display font-semibold text-lg">Application Status</h3>
        <p className="text-sm text-muted">Pipeline health of generated applications</p>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <ChartContainer config={chartConfig} className="h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }} layout="vertical">
              <CartesianGrid horizontal={false} strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis type="number" hide />
              <YAxis 
                type="category" 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tickMargin={12}
                className="text-xs font-medium fill-muted"
                fontSize={12}
                width={100}
              />
              <ChartTooltip 
                cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                content={<ChartTooltipContent hideLabel />}
              />
              <Bar 
                dataKey="count" 
                radius={[0, 4, 4, 0]}
                barSize={24}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
