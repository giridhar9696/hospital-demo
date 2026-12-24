"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
} from "recharts";

export function AdminCharts({
  deptData,
  trendData,
}: {
  deptData: { name: string; appointments: number }[];
  trendData: { month: string; appointments: number; revenue: number }[];
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-hairline rounded-[4px] p-6">
        <h2 className="font-display text-[17px] font-medium text-navy mb-1">
          Monthly Appointments & Revenue
        </h2>
        <p className="text-[12.5px] text-ink-muted mb-6">
          Aggregated from recorded database appointments & verified INR payments
        </p>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#DCE3E8" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#5A6672" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 12, fill: "#5A6672" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #DCE3E8",
                  borderRadius: "4px",
                  fontSize: "13px",
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue (₹)"
                stroke="#142B4A"
                fill="#142B4A"
                fillOpacity={0.08}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="lg:col-span-5 bg-white border border-hairline rounded-[4px] p-6">
        <h2 className="font-display text-[17px] font-medium text-navy mb-1">
          By Department
        </h2>
        <p className="text-[12.5px] text-ink-muted mb-6">
          Active appointment distribution
        </p>
        <div className="h-[260px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptData} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
              <CartesianGrid stroke="#DCE3E8" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#5A6672" }} axisLine={false} tickLine={false} />
              <YAxis dataKey="name" type="category" width={92} tick={{ fontSize: 12, fill: "#373F46" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #DCE3E8",
                  borderRadius: "4px",
                  fontSize: "13px",
                }}
              />
              <Bar dataKey="appointments" name="Appointments" fill="#397D91" radius={[0, 3, 3, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
