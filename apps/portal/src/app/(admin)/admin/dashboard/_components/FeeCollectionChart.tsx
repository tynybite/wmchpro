'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@wmchpro/ui';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, ResponsiveContainer } from 'recharts';

interface FeeData {
  month: string;
  paid: number;
  pending: number;
}

const chartConfig = {
  paid: {
    label: 'Collected',
    color: 'hsl(152, 68%, 45%)',
  },
  pending: {
    label: 'Pending',
    color: 'hsl(0, 84%, 60%)',
  },
} satisfies ChartConfig;

export function FeeCollectionChart() {
  const [data, setData] = useState<FeeData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const res = await clientApi.get('/admin/dashboard/analytics/fees');
      if (res.success && res.data) {
        setData(res.data as FeeData[]);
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
        No fee collection data
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[350px] bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="mb-4 shrink-0">
        <h3 className="font-display font-semibold text-lg">Fee Collection</h3>
        <p className="text-sm text-muted">Collected vs pending fees (6 months)</p>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <ChartContainer config={chartConfig} className="h-full w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" strokeOpacity={0.15} />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                fontSize={11}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                fontSize={11}
                width={50}
              />
              <ChartTooltip
                cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                content={<ChartTooltipContent />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="paid"
                stackId="fees"
                fill="var(--color-paid)"
                radius={[0, 0, 0, 0]}
                animationDuration={600}
              />
              <Bar
                dataKey="pending"
                stackId="fees"
                fill="var(--color-pending)"
                radius={[4, 4, 0, 0]}
                animationDuration={600}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
