"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { useUsage } from "@/lib/use-usage";

const colors = ["#45e9b4", "#7096ff", "#b276ff", "#f3b75d", "#394254"];

export function UsagePage() {
  const { data, error, loading } = useUsage(7);
  if (error) return <Card className="p-8 text-sm text-amber-200">无法加载实时分析，请重新登录后再试。</Card>;
  if (loading || !data) return <div className="h-[500px] animate-pulse rounded-2xl border border-white/[.06] bg-white/[.025]" />;
  const daily = data.timeseries.map((row) => ({ ...row, day: new Date(row.date).getDate().toString() }));
  const totalModelRequests = data.models.reduce((sum, item) => sum + item.requests, 0) || 1;
  const models = data.models.map((item, index) => ({ name: item.model, value: item.requests, percent: item.requests / totalModelRequests * 100, color: colors[index % colors.length] }));
  return <div><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-emerald-300">Analytics / Usage</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Usage analytics</h1><p className="mt-2 text-sm text-white/35">理解每个模型带来的调用、Token 与成本。</p></div><div className="mt-7 grid gap-3 xl:grid-cols-[1.6fr_1fr]"><Card className="border-white/[.07] bg-white/[.025] p-5 shadow-none"><p className="text-sm text-white/70">Daily activity</p><p className="mt-1 text-[10px] text-white/25">请求量与 Token 用量 · 最近 7 天</p><div className="mt-5 h-[360px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={daily}><CartesianGrid stroke="rgba(255,255,255,.045)" vertical={false} /><XAxis dataKey="day" tick={{ fill: "rgba(255,255,255,.25)", fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "rgba(255,255,255,.2)", fontSize: 9 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: "#10161d", border: "1px solid rgba(255,255,255,.08)", borderRadius: 12, fontSize: 11 }} /><Bar dataKey="requests" fill="#45e9b4" radius={[4, 4, 0, 0]} /><Bar dataKey="tokens" fill="#7096ff" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></Card><Card className="border-white/[.07] bg-white/[.025] p-5 shadow-none"><p className="text-sm text-white/70">Models</p><p className="mt-1 text-[10px] text-white/25">请求占比</p>{models.length ? <><div className="h-[260px]"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={models} dataKey="value" innerRadius={70} outerRadius={96} paddingAngle={4} stroke="none">{models.map((model) => <Cell key={model.name} fill={model.color} />)}</Pie></PieChart></ResponsiveContainer></div><div className="space-y-3">{models.map((model) => <div key={model.name} className="flex items-center justify-between text-xs"><span className="flex items-center gap-2 text-white/40"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: model.color }} />{model.name}</span><span className="font-mono text-white/65">{model.percent.toFixed(1)}%</span></div>)}</div></> : <p className="py-28 text-center text-xs text-white/25">暂无模型调用</p>}</Card></div></div>;
}
