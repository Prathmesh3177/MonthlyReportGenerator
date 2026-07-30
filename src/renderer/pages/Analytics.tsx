import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { AnalyticsIcon } from '../components/Icons';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function Analytics() {
  const navigate = useNavigate();
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());

  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      if (window.api && window.api.getAnalytics) {
        const data = await window.api.getAnalytics(selectedMonth, selectedYear);
        setAnalyticsData(data);
      }
    } catch (err) {
      console.error('Failed to load analytics:', err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  // Heatmap calculation (last 90 days grid)
  const heatmapGrid = useMemo(() => {
    if (!analyticsData || !analyticsData.heatmapCounts) return [];
    const counts = analyticsData.heatmapCounts;
    const grid: { date: string; count: number; level: number }[] = [];
    const today = new Date();

    for (let i = 89; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const count = counts[dateStr] || 0;
      let level = 0;
      if (count > 0 && count <= 2) level = 1;
      else if (count > 2 && count <= 4) level = 2;
      else if (count > 4) level = 3;

      grid.push({ date: dateStr, count, level });
    }
    return grid;
  }, [analyticsData]);

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto max-w-7xl mx-auto w-full">
      {/* Header Banner & Date Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#242424] p-5 rounded-2xl border border-[#333333]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6ee7b7]/10 text-[#6ee7b7] flex items-center justify-center border border-[#6ee7b7]/20">
            <AnalyticsIcon size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#f8fafc]">Work Analytics & Insights</h1>
            <p className="text-xs text-[#94a3b8]">Track productivity trends, project breakdown, and tag metrics</p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-3">
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
          >
            {MONTH_NAMES.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="number"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="w-24 bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl px-3 py-2 text-xs text-[#f8fafc] outline-none focus:border-[#6ee7b7]"
          />
        </div>
      </div>

      {/* Metrics Row */}
      {analyticsData && analyticsData.metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Entries Logged</span>
            <div className="text-2xl font-black text-[#6ee7b7] font-mono">
              {analyticsData.metrics.totalEntriesThisMonth}
            </div>
            <span className="text-[10px] text-[#64748b]">Selected Month</span>
          </div>

          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Most Active Project</span>
            <div className="text-lg font-bold text-[#60a5fa] truncate">
              {analyticsData.metrics.mostActiveProjectName}
            </div>
            <span className="text-[10px] text-[#64748b]">Top Target</span>
          </div>

          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Top Category Tag</span>
            <div className="text-lg font-bold text-[#a78bfa] truncate">
              {analyticsData.metrics.mostUsedTag}
            </div>
            <span className="text-[10px] text-[#64748b]">Most Frequent Tag</span>
          </div>

          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-4 space-y-1">
            <span className="text-[11px] text-[#94a3b8]">Avg / Working Day</span>
            <div className="text-2xl font-black text-[#fbbf24] font-mono">
              {analyticsData.metrics.avgPerWorkingDay}
            </div>
            <span className="text-[10px] text-[#64748b]">Across {analyticsData.metrics.activeDaysCount} Days</span>
          </div>
        </div>
      )}

      {/* Grid of Main Charts */}
      {analyticsData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Chart 1: Tag Distribution Bar Chart */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#f8fafc] border-b border-[#333333] pb-2">
              Category Tag Breakdown
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={analyticsData.tagDistribution}>
                  <XAxis type="number" stroke="#64748b" fontSize={11} />
                  <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={11} width={70} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1a1a1a', borderColor: '#333', borderRadius: '8px', fontSize: '11px' }}
                  />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {analyticsData.tagDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 2: Daily Activity Trend */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#f8fafc] border-b border-[#333333] pb-2">
              Daily Productivity Trend
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analyticsData.dailyActivity}>
                  <XAxis dataKey="day" stroke="#64748b" fontSize={10} interval={4} />
                  <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1a1a1a', borderColor: '#333', borderRadius: '8px', fontSize: '11px' }}
                  />
                  <Line type="monotone" dataKey="entries" stroke="#6ee7b7" strokeWidth={2} dot={{ r: 3, fill: '#6ee7b7' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 3: Project Distribution Pie Chart */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#f8fafc] border-b border-[#333333] pb-2">
              Project Distribution
            </h3>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analyticsData.projectDistribution}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, count }) => `${name} (${count})`}
                    onClick={() => navigate('/timeline')}
                  >
                    {analyticsData.projectDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-proj-${index}`} fill={entry.color} cursor="pointer" />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1a1a1a', borderColor: '#333', borderRadius: '8px', fontSize: '11px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Chart 4: 90-Day Contribution Heatmap */}
          <div className="bg-[#242424] border border-[#333333] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#f8fafc] border-b border-[#333333] pb-2">
              90-Day Activity Contribution Grid
            </h3>
            <div className="flex flex-wrap gap-1.5 p-2 bg-[#1a1a1a] rounded-xl border border-[#333333] max-h-60 overflow-y-auto">
              {heatmapGrid.map((item, idx) => {
                let cellBg = 'bg-[#262626]';
                if (item.level === 1) cellBg = 'bg-[#064e3b]';
                if (item.level === 2) cellBg = 'bg-[#059669]';
                if (item.level === 3) cellBg = 'bg-[#6ee7b7]';

                return (
                  <div
                    key={idx}
                    title={`${item.date}: ${item.count} entries`}
                    className={`w-3.5 h-3.5 rounded-sm ${cellBg} transition-transform hover:scale-125 cursor-pointer`}
                  />
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#94a3b8]">
              <span>90 Days Ago</span>
              <div className="flex items-center gap-1">
                <span>Less</span>
                <span className="w-2.5 h-2.5 rounded-sm bg-[#262626]" />
                <span className="w-2.5 h-2.5 rounded-sm bg-[#064e3b]" />
                <span className="w-2.5 h-2.5 rounded-sm bg-[#059669]" />
                <span className="w-2.5 h-2.5 rounded-sm bg-[#6ee7b7]" />
                <span>More</span>
              </div>
              <span>Today</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
