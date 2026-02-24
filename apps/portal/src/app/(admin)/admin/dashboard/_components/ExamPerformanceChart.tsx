'use client';

import { useEffect, useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@wmchpro/ui';
import { RadialBarChart, RadialBar, ResponsiveContainer, Legend } from 'recharts';

interface ExamData {
  type: string;
  average: number;
  fullMark: number;
}

const TYPE_COLORS: Record<string, string> = {
  INTERNAL: '#3b82f6',
  EXTERNAL: '#f59e0b',
  PRACTICAL: '#10b981',
};

const TYPE_LABELS: Record<string, string> = {
  INTERNAL: 'Internal',
  EXTERNAL: 'External',
  PRACTICAL: 'Practical',
};

export function ExamPerformanceChart() {
  const [data, setData] = useState<ExamData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const res = await clientApi.get('/admin/dashboard/analytics/exams');
      if (res.success && res.data) {
        setData(res.data as ExamData[]);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const chartConfig = data.reduce((acc, curr) => {
    acc[curr.type.toLowerCase()] = {
      label: TYPE_LABELS[curr.type] || curr.type,
      color: TYPE_COLORS[curr.type] || '#94a3b8',
    };
    return acc;
  }, {} as ChartConfig);

  const chartData = data.map((item) => ({
    name: TYPE_LABELS[item.type] || item.type,
    value: item.average,
    fill: TYPE_COLORS[item.type] || '#94a3b8',
  }));

  if (loading) {
    return (
      <div className="h-[350px] flex items-center justify-center bg-surface border border-border rounded-xl">
        <div className="h-6 w-6 border-2 border-primary-500/20 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (chartData.length === 0 || chartData.every((d) => d.value === 0)) {
    return (
      <div className="h-[350px] flex items-center justify-center bg-surface border border-border rounded-xl text-muted text-sm">
        No exam performance data
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[350px] bg-surface border border-border rounded-xl p-6 shadow-sm">
      <div className="mb-4 shrink-0">
        <h3 className="font-display font-semibold text-lg">Exam Performance</h3>
        <p className="text-sm text-muted">Average scores by exam type (%)</p>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <ChartContainer config={chartConfig} className="h-full w-full mx-auto">
          <ResponsiveContainer width="100%" height="100%">
            <RadialBarChart
              data={chartData}
              cx="50%"
              cy="50%"
              innerRadius="30%"
              outerRadius="90%"
              startAngle={180}
              endAngle={0}
              barSize={16}
            >
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
              <RadialBar
                dataKey="value"
                background={{ fill: 'rgba(0,0,0,0.04)' }}
                cornerRadius={8}
                animationDuration={800}
              />
              <Legend
                verticalAlign="bottom"
                height={36}
                iconType="circle"
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
              />
            </RadialBarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
