'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@wmchpro/ui';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend } from 'recharts';

interface LeadsData {
  status: string;
  count: number;
}

const STATUS_COLORS: Record<string, string> = {
  NEW: '#3b82f6',
  CONTACTED: '#eab308',
  QUALIFIED: '#8b5cf6',
  CONVERTED: '#22c55e',
  DEAD: '#ef4444',
};

export function LeadsPieChart() {
  const [data, setData] = useState<LeadsData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const res = await clientApi.get('/admin/dashboard/analytics/leads');
      if (res.success && res.data) {
        setData((res.data as LeadsData[]).filter((d: LeadsData) => d.count > 0));
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const chartConfig = data.reduce((acc, curr) => {
    acc[curr.status.toLowerCase()] = {
      label: curr.status.charAt(0) + curr.status.slice(1).toLowerCase(),
      color: STATUS_COLORS[curr.status] || '#94a3b8',
    };
    return acc;
  }, {} as ChartConfig);

  const chartData = data.map(item => ({
    ...item,
    fill: STATUS_COLORS[item.status] || '#94a3b8',
    name: item.status.charAt(0) + item.status.slice(1).toLowerCase()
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
        No active leads available
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[350px] bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="mb-4 shrink-0">
        <h3 className="font-display font-semibold text-lg">Lead Distribution</h3>
        <p className="text-sm text-muted">Current status of all system leads</p>
      </div>

      <div className="flex-1 min-h-0 w-full relative">
        <ChartContainer config={chartConfig} className="h-full w-full mx-auto">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="count"
                nameKey="name"
                innerRadius="65%"
                outerRadius="90%"
                strokeWidth={2}
                paddingAngle={2}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.fill} />
                ))}
              </Pie>
              <ChartTooltip
                cursor={{ fill: 'rgba(0,0,0,0.05)' }}
                content={<ChartTooltipContent hideLabel />}
              />
              <Legend 
                verticalAlign="bottom" 
                height={36} 
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }}
              />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
