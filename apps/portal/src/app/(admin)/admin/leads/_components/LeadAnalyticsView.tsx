import React, { useMemo } from "react";
import type { Lead } from "@wmchpro/types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
} from "recharts";
import { TrendingUp, Users, Target, Activity, Award } from "lucide-react";



interface Props {
  leads: Lead[];
}

export function LeadAnalyticsView({ leads }: Props) {
  const stats = useMemo(() => {
    const total = leads.length;
    const newLeads = leads.filter((l) => l.status === "NEW").length;
    const contacted = leads.filter((l) => l.status === "CONTACTED").length;
    const admitted = leads.filter((l) => l.status === "ADMITTED").length;
    


    // By status array for BarChart
    const byStatus = [
      { name: "New", count: newLeads, fill: "#3b82f6" },       // blue-500
      { name: "Contacted", count: contacted, fill: "#eab308" }, // yellow-500
      { name: "Admitted", count: admitted, fill: "#22c55e" },  // green-500
      { name: "Rejected", count: leads.filter(l => l.status === "REJECTED").length, fill: "#9ca3af" } // gray-400
    ];

    // By Program for PieChart
    const programMap: Record<string, number> = {};
    leads.forEach((l) => {
      programMap[l.program] = (programMap[l.program] || 0) + 1;
    });
    
    const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884d8", "#e11d48", "#10b981"];
    const byProgram = Object.entries(programMap)
      .map(([name, value], idx) => ({ name, value, fill: COLORS[idx % COLORS.length] }))
      .sort((a,b) => b.value - a.value);

    // Timeline trend (leads per day for the last 30 days, or just grouped by date)
    const timelineMap: Record<string, number> = {};
    const timelineData = [];

    // Group leads by date
    [...leads]
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .forEach(l => {
        const date = new Date(l.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        timelineMap[date] = (timelineMap[date] || 0) + 1;
      });

    for (const [date, count] of Object.entries(timelineMap)) {
       timelineData.push({ date, leads: count });
    }

    // Conversion Rate
    const conversionRate = total > 0 ? ((admitted / total) * 100).toFixed(1) : 0;

    return { total, newLeads, contacted, admitted, conversionRate, byStatus, byProgram, timelineData };
  }, [leads]);

  const StatCard = ({ title, value, icon: Icon, trendStr, color }: any) => (
    <div className="bg-surface p-6 rounded-2xl border border-border shadow-sm flex items-start justify-between">
      <div>
        <p className="text-sm font-medium text-muted mb-1">{title}</p>
        <h3 className="text-3xl font-bold text-foreground mb-2">{value}</h3>
        {trendStr && (
           <p className="text-xs font-medium text-green-600 flex items-center gap-1">
             <TrendingUp className="w-3 h-3" />
             {trendStr}
           </p>
        )}
      </div>
      <div className={`p-3 rounded-xl ${color}`}>
        <Icon className="w-6 h-6" />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      
      {/* Top Value Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Leads (Loaded)" value={stats.total} icon={Users} color="bg-surface-2 text-foreground" />

        <StatCard title="New Uncontacted" value={stats.newLeads} icon={Target} color="bg-indigo-50 text-indigo-600" />
        <StatCard title="Conversion Rate" value={`${stats.conversionRate}%`} icon={Award} color="bg-green-50 text-green-600" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Pipeline / Status Bar Chart */}
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-sm">
          <h3 className="text-lg font-semibold text-foreground mb-6">Pipeline Velocity</h3>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.byStatus} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#6b7280', fontSize: 12}} />
                <Tooltip 
                  cursor={{ fill: '#f9fafb' }} 
                  contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} 
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {stats.byStatus.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Programs / Course Distribution Pie Chart */}
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-sm flex flex-col">
          <h3 className="text-lg font-semibold text-foreground mb-2">Demand by Program</h3>
          <div className="flex-1 min-h-[280px]">
             {stats.byProgram.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.byProgram}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="none"
                    >
                      {stats.byProgram.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      itemStyle={{ color: '#111827', fontWeight: 500 }}
                    />
                    <Legend 
                      verticalAlign="bottom" 
                      height={36} 
                      iconType="circle"
                      wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
             ) : (
                <div className="h-full flex items-center justify-center text-sm text-muted">Not enough data</div>
             )}
          </div>
        </div>

        {/* Lead Generation Over Time - Area Chart */}
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-sm lg:col-span-2">
           <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-semibold text-foreground">Lead Generation Trend</h3>
              <p className="text-xs text-muted bg-surface-2 px-3 py-1 rounded-full border border-border">Chronological</p>
           </div>
           
           <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.timelineData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} dy={10} minTickGap={30} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 11}} />
                <Tooltip 
                   contentStyle={{ borderRadius: '8px', border: '1px solid #e5e7eb', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Area type="monotone" dataKey="leads" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorLeads)" />
              </AreaChart>
            </ResponsiveContainer>
           </div>
        </div>

      </div>

    </div>
  );
}
