'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@wmchpro/ui';
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from 'recharts';

interface AttendanceData {
  subject: string;
  rate: number;
  fullMark: number;
}

const chartConfig = {
  rate: {
    label: 'Attendance %',
    color: 'hsl(162, 73%, 46%)',
  },
} satisfies ChartConfig;

export function AttendanceRadarChart() {
  const [data, setData] = useState<AttendanceData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const res = await clientApi.get('/admin/dashboard/analytics/attendance');
      if (res.success && res.data) {
        setData(res.data as AttendanceData[]);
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
        No attendance data available
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[350px] bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="mb-4 shrink-0">
        <h3 className="font-display font-semibold text-lg">Attendance Rates</h3>
        <p className="text-sm text-muted">Subject-wise attendance overview</p>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <ChartContainer config={chartConfig} className="h-full w-full mx-auto">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={data} cx="50%" cy="50%" outerRadius="70%">
              <PolarGrid strokeOpacity={0.15} />
              <PolarAngleAxis
                dataKey="subject"
                tick={{ fontSize: 11, fill: 'var(--color-muted, #94a3b8)' }}
                tickLine={false}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 100]}
                tick={{ fontSize: 10, fill: 'var(--color-muted, #94a3b8)' }}
                axisLine={false}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="line" />}
              />
              <Radar
                name="Attendance"
                dataKey="rate"
                stroke="hsl(162, 73%, 46%)"
                fill="hsl(162, 73%, 46%)"
                fillOpacity={0.25}
                strokeWidth={2}
                animationDuration={800}
                dot={{ r: 3, fill: 'hsl(162, 73%, 46%)' }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
