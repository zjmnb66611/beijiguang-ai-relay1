"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Activity, CheckCircle2, Clock3, Cpu, KeyRound, Radio } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useUsage } from "@/lib/use-usage";

function formatCompact(value: number) {
  return new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function Metric({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Activity }) {
  return <motion.div whileHover={{ y: -4 }} transition={{ duration: .3 }}><Card className="border-white/[.07] bg-white/[.025] p-5 shadow-none"><div className="flex items-center justify-between"><span className="text-xs text-white/35">{label}</span><Icon className="h-4 w-4 text-white/22" /></div><p className="mt-4 font-mono text-2xl tracking-[-.04em] text-white/90">{value}</p><p className="mt-2 text-[10px] text-emerald-300">实时数据 <span className="text-white/20">最近 7 天</span></p></Card></motion.div>;
}

export function DashboardOverview() {
  const { data, error, loading } = useUsage(7);
  if (error) return <Card className="border-amber-300/15 bg-amber-300/[.04] p-8"><p className="text-sm text-amber-200">无法加载实时用量。请先登录，或从登录页进入游客体验。</p><Button asChild className="mt-5"><Link href="/login">返回登录</Link></Button></Card>;
  if (loading || !data) return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-32 animate-pulse rounded-2xl border border-white/[.06] bg-white/[.025]" />)}</div>;

  const chartData = data.timeseries.map((row) => ({ ...row, time: new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric" }).format(new Date(row.date)) }));
  return <div>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-emerald-300">Workspace / Live control plane</p><h1 className="mt-2 text-2xl font-semibold tracking-[-.035em] sm:text-3xl">模型网关运行概览</h1><p className="mt-2 text-sm text-white/35">每一条指标都来自真实网关日志；游客模式会明确使用演示数据。</p></div><Button asChild size="sm"><Link href="/dashboard/keys"><KeyRound className="mr-2 h-3.5 w-3.5" /> 管理 API Keys</Link></Button></div>
    <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Requests" value={formatCompact(data.metrics.requests)} icon={Radio} /><Metric label="Tokens" value={formatCompact(data.metrics.tokens)} icon={Cpu} /><Metric label="Success rate" value={`${data.metrics.successRate.toFixed(2)}%`} icon={CheckCircle2} /><Metric label="Average latency" value={`${data.metrics.latencyMs}ms`} icon={Clock3} /></div>
    <div className="mt-3 grid gap-3 xl:grid-cols-[1.75fr_1fr]">
      <Card className="border-white/[.07] bg-white/[.025] p-5 shadow-none"><div className="flex items-center justify-between"><div><p className="text-sm text-white/75">Request volume</p><p className="mt-1 text-[10px] text-white/28">Requests · last 7 days</p></div><span className="font-mono text-xs text-emerald-300">${data.metrics.costUsd.toFixed(4)}</span></div><div className="mt-5 h-[300px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs><linearGradient id="volumeGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#45e9b4" stopOpacity={.32} /><stop offset="100%" stopColor="#45e9b4" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="rgba(255,255,255,.045)" vertical={false} /><XAxis dataKey="time" tick={{ fill: "rgba(255,255,255,.24)", fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis tick={{ fill: "rgba(255,255,255,.2)", fontSize: 9 }} axisLine={false} tickLine={false} /><Tooltip contentStyle={{ background: "#10161d", border: "1px solid rgba(255,255,255,.08)", borderRadius: 12, fontSize: 11 }} /><Area type="monotone" dataKey="requests" stroke="#45e9b4" strokeWidth={2} fill="url(#volumeGradient)" /></AreaChart></ResponsiveContainer></div></Card>
      <Card className="border-white/[.07] bg-white/[.025] p-5 shadow-none"><div className="flex items-center justify-between"><div><p className="text-sm text-white/75">Models</p><p className="mt-1 text-[10px] text-white/28">Request distribution</p></div><Activity className="h-4 w-4 text-emerald-300" /></div><div className="mt-6 space-y-4">{data.models.length ? data.models.map((model) => { const width = data.metrics.requests ? Math.max(4, model.requests / data.metrics.requests * 100) : 4; return <div key={model.model}><div className="mb-2 flex justify-between text-xs"><span className="text-white/60">{model.model}</span><span className="font-mono text-white/30">{formatCompact(model.requests)}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/[.05]"><motion.div initial={{ width: 0 }} animate={{ width: `${width}%` }} className="h-full rounded-full bg-emerald-300/70" /></div></div>; }) : <p className="py-16 text-center text-xs text-white/25">完成第一次调用后，这里会出现模型分布。</p>}</div></Card>
    </div>
    <Card className="mt-3 overflow-hidden border-white/[.07] bg-white/[.025] shadow-none"><div className="border-b border-white/[.06] px-5 py-4"><p className="text-sm text-white/75">Recent requests</p><p className="mt-1 text-[10px] text-white/28">最近 12 条网关调用</p></div>{data.recent.length ? <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead className="text-[9px] uppercase tracking-[.14em] text-white/22"><tr>{["Request", "Model", "Status", "Latency", "Tokens", "Time"].map((head) => <th key={head} className="px-5 py-3 font-medium">{head}</th>)}</tr></thead><tbody>{data.recent.map((row) => <tr key={row.requestId} className="border-t border-white/[.05] text-white/45"><td className="px-5 py-3.5 font-mono text-[10px] text-white/65">{row.requestId}</td><td className="px-5 py-3.5">{row.model}</td><td className="px-5 py-3.5"><span className={`rounded-full px-2 py-1 font-mono text-[9px] ${row.success ? "bg-emerald-300/[.08] text-emerald-300" : "bg-amber-300/[.08] text-amber-300"}`}>{row.statusCode}</span></td><td className="px-5 py-3.5 font-mono text-[10px]">{row.latencyMs}ms</td><td className="px-5 py-3.5 font-mono text-[10px]">{row.tokens}</td><td className="px-5 py-3.5 text-white/25">{new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit" }).format(new Date(row.createdAt))}</td></tr>)}</tbody></table></div> : <div className="py-14 text-center text-xs text-white/25">暂无真实调用记录</div>}</Card>
  </div>;
}
