"use client";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const PIE_COLORS = ["#00B86B", "#071B2D", "#FFB020", "#0EA5E9", "#8B5CF6", "#E5484D"];

export default function AdminReportsClient({ contestCategories, txBreakdown, metrics }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#071B2D]">Platform Analytics &amp; Reports</h1>
        <p className="text-xs text-slate-500">
          Aggregated MongoDB insights across contests, user engagement, and INR wallet flow.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ["Avg Teams / Match", metrics.avgTeamsPerMatch],
          ["Avg Entries / Contest", metrics.avgEntriesPerContest],
          ["Total INR Credited", `₹${Number(metrics.totalCredited).toLocaleString("en-IN")}`],
          ["Total INR Entered", `₹${Number(metrics.totalDebited).toLocaleString("en-IN")}`],
        ].map(([label, val]) => (
          <div key={label} className="cm-card p-4">
            <p className="text-[10px] font-bold uppercase text-slate-500">{label}</p>
            <p className="text-xl font-black text-[#071B2D] mt-1">{val}</p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="cm-card p-5 space-y-3">
          <h3 className="text-sm font-black text-[#071B2D]">Contests by Category</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={contestCategories}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={88}
                  label
                >
                  {contestCategories.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cm-card p-5 space-y-3">
          <h3 className="text-sm font-black text-[#071B2D]">INR Volume by Transaction Type</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={txBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="type" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="volume" name="Volume (₹)" fill="#00B86B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
