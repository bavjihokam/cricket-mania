"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

export default function AdminOverviewCharts({ activitySeries, matchParticipationSeries }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="cm-card p-5 space-y-3">
        <div>
          <h3 className="text-sm font-black text-[#071B2D]">
            Registrations, Active Users &amp; Wallet Volume (7 Days)
          </h3>
          <p className="text-[11px] text-slate-500">
            Daily trend of user signups, contest entries, and INR wallet transactions.
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={activitySeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="registrations"
                name="Registrations"
                stroke="#071B2D"
                fill="#071B2D"
                fillOpacity={0.18}
              />
              <Area
                type="monotone"
                dataKey="entries"
                name="Contest Entries"
                stroke="#00B86B"
                fill="#00B86B"
                fillOpacity={0.25}
              />
              <Area
                type="monotone"
                dataKey="transactions"
                name="Wallet Txns"
                stroke="#FFB020"
                fill="#FFB020"
                fillOpacity={0.18}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="cm-card p-5 space-y-3">
        <div>
          <h3 className="text-sm font-black text-[#071B2D]">
            Match &amp; Contest Participation
          </h3>
          <p className="text-[11px] text-slate-500">
            Fantasy teams drafted and contests entered per fixture.
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={matchParticipationSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="match" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="teams" name="Fantasy Teams" fill="#071B2D" radius={[6, 6, 0, 0]} />
              <Bar dataKey="entries" name="Contest Entries" fill="#00B86B" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
