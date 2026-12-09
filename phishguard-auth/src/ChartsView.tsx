
import { useState, useEffect } from 'react';

import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from 'recharts';

import {
  Shield,
  AlertTriangle,
  FileText,
  Mail
} from 'lucide-react';

import ScoreInfoNote from '../components/ScoreInfoNote';

const COLORS = {
  Phishing: '#ef4444',
  Suspicious: '#eab308',
  Safe: '#22c55e'
};

export default function ChartsView() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch(
          'http://127.0.0.1:8000/api/dashboard/stats',
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem('phishguard_token')}`
            }
          }
        );

        if (res.ok) {
          setData(await res.json());
        }
      } catch (e) {
        console.error('Dashboard stats error:', e);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="text-slate-400">
        Loading dashboard...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-slate-400">
        No data available.
      </div>
    );
  }

  const hasPieData =
    data.pie_data?.some((d: any) => d.value > 0);

  const hasBarData =
    data.bar_data?.length > 0;

  return (
    <div className="space-y-6">

      {/* Dashboard Heading */}
      <div className="mb-2">
        <h1 className="text-3xl font-bold text-white">
          Dashboard Overview
        </h1>

        {/* Informational Note */}
        <div className="mt-3">
          <ScoreInfoNote variant="short" />
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">

        {/* Total Analyses */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center gap-4">
          <Shield className="h-10 w-10 text-cyan-500" />

          <div>
            <p className="text-xs text-slate-500 uppercase">
              Total Analyses
            </p>

            <p className="text-2xl font-bold text-white">
              {data.stats.total}
            </p>
          </div>
        </div>

        {/* High Risk */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center gap-4">
          <AlertTriangle className="h-10 w-10 text-red-500" />

          <div>
            <p className="text-xs text-slate-500 uppercase">
              High Risk
            </p>

            <p className="text-2xl font-bold text-white">
              {data.stats.high_risk}
            </p>
          </div>
        </div>

        {/* Files Scanned */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center gap-4">
          <FileText className="h-10 w-10 text-purple-500" />

          <div>
            <p className="text-xs text-slate-500 uppercase">
              Files Scanned
            </p>

            <p className="text-2xl font-bold text-white">
              {data.stats.files_scanned}
            </p>
          </div>
        </div>

        {/* Emails Fetched */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex items-center gap-4">
          <Mail className="h-10 w-10 text-green-500" />

          <div>
            <p className="text-xs text-slate-500 uppercase">
              Emails Fetched
            </p>

            <p className="text-2xl font-bold text-white">
              {data.stats.emails_fetched}
            </p>
          </div>
        </div>

      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Pie Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">

          <h2 className="text-lg font-bold text-white mb-4">
            Threat Distribution
          </h2>

          {hasPieData ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>

                <Pie
                  data={data.pie_data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={50}
                  label
                >
                  {data.pie_data.map((entry: any) => (
                    <Cell
                      key={entry.name}
                      fill={
                        COLORS[
                          entry.name as keyof typeof COLORS
                        ] || '#64748b'
                      }
                    />
                  ))}
                </Pie>

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px'
                  }}
                />

                <Legend />

              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-slate-500">
              No data yet
            </div>
          )}

        </div>

        {/* Bar Chart */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">

          <h2 className="text-lg font-bold text-white mb-4">
            Top Suspicious Senders
          </h2>

          {hasBarData ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.bar_data}>

                <XAxis
                  dataKey="sender"
                  stroke="#64748b"
                  tick={{ fontSize: 10 }}
                />

                <YAxis stroke="#64748b" />

                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    border: '1px solid #334155',
                    borderRadius: '8px'
                  }}
                />

                <Bar
                  dataKey="count"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                />

              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-slate-500">
              No data yet
            </div>
          )}

        </div>

      </div>

      {/* Line Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">

        <h2 className="text-lg font-bold text-white mb-4">
          Analyses Last 7 Days
        </h2>

        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={data.line_data}>

            <XAxis
              dataKey="date"
              stroke="#64748b"
            />

            <YAxis stroke="#64748b" />

            <Tooltip
              contentStyle={{
                backgroundColor: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px'
              }}
            />

            <Legend />

            <Line
              type="monotone"
              dataKey="Low"
              stroke="#22c55e"
              strokeWidth={2}
            />

            <Line
              type="monotone"
              dataKey="Medium"
              stroke="#eab308"
              strokeWidth={2}
            />

            <Line
              type="monotone"
              dataKey="High"
              stroke="#ef4444"
              strokeWidth={2}
            />

          </LineChart>
        </ResponsiveContainer>

      </div>

    </div>
  );
}
