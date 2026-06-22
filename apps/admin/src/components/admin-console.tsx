"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, BarChart3, Bell, CircleDollarSign, Cpu, LogOut, Orbit, Search, ShieldCheck, Users, WalletCards, Zap } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, cn } from "@beijiguang/ui";
import { adminApi, clearAdminSession, setAdminAccessToken } from "@/lib/api-client";

type Tab = "overview" | "users" | "models" | "billing";
type UserStatus = "active" | "suspended" | "banned";
type UserRow = { id: string; name: string | null; email: string; plan: string; subscriptionStatus: string; role: string; status: UserStatus; monthlyTokenQuota: string; emailVerifiedAt: string | null; _count: { apiKeys: number; usageLogs: number } };
type ModelRow = { id: string; slug: string; provider: string; enabled: boolean; priority: number; inputCostPerMToken: string; outputCostPerMToken: string; maxContextTokens: number };
type OverviewData = { metrics: { activeUsers: number; activeSubscriptions: number; requests24h: number; successRate24h: number; latencyMs24h: number; revenueCentsMonth: number }; models: ModelRow[] };

const tabs = [{ id: "overview" as const, label: "Overview", icon: BarChart3 }, { id: "users" as const, label: "Users", icon: Users }, { id: "models" as const, label: "Models", icon: Cpu }, { id: "billing" as const, label: "Billing", icon: CircleDollarSign }];

function Login({ onSuccess }: { onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true);
    const data = new FormData(event.currentTarget);
    try {
      const session = await adminApi<{ accessToken: string; user: { role: string } }>("/api/auth/login", { method: "POST", body: JSON.stringify({ email: data.get("email"), password: data.get("password") }) });
      if (!session.user.role.includes("admin")) throw new Error("FORBIDDEN");
      setAdminAccessToken(session.accessToken); onSuccess();
    } catch { toast.error("管理员身份验证失败"); } finally { setLoading(false); }
  }
  return <main className="grid min-h-screen place-items-center bg-[#070a0e] p-5"><Card className="w-full max-w-md p-8"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/[.08] text-emerald-300"><Orbit className="h-5 w-5" /></span><div><p className="font-semibold tracking-[.12em]">北极光</p><p className="font-mono text-[9px] uppercase tracking-[.18em] text-white/30">Secure admin access</p></div></div><h1 className="mt-8 text-2xl font-semibold tracking-[-.04em]">管理员登录</h1><p className="mt-2 text-sm text-white/35">使用拥有 admin 或 super_admin 角色的账户。</p><form onSubmit={submit} className="mt-7 space-y-4"><label className="block"><span className="mb-2 block text-xs text-white/45">邮箱</span><input name="email" required type="email" autoComplete="email" className="h-11 w-full rounded-xl border border-white/[.08] bg-black/20 px-4 text-sm outline-none focus:border-emerald-300/30" /></label><label className="block"><span className="mb-2 block text-xs text-white/45">密码</span><input name="password" required type="password" minLength={8} autoComplete="current-password" className="h-11 w-full rounded-xl border border-white/[.08] bg-black/20 px-4 text-sm outline-none focus:border-emerald-300/30" /></label><Button className="w-full" disabled={loading}>{loading ? "验证中…" : "进入控制平面"}</Button></form></Card></main>;
}

function Metric({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Activity }) { return <motion.div whileHover={{ y: -4 }}><Card className="p-5"><div className="flex items-center justify-between"><span className="text-xs text-white/35">{label}</span><Icon className="h-4 w-4 text-white/22" /></div><p className="mt-4 font-mono text-2xl tracking-[-.04em]">{value}</p><p className="mt-2 text-[10px] text-emerald-300">Live database</p></Card></motion.div>; }
function StatusBadge({ status }: { status: UserStatus }) { return <span className={cn("rounded-full px-2 py-1 text-[9px]", status === "active" ? "bg-emerald-300/[.08] text-emerald-300" : status === "suspended" ? "bg-amber-300/[.08] text-amber-300" : "bg-rose-300/[.08] text-rose-300")}>{status}</span>; }

export function AdminConsole() {
  const [tab, setTab] = useState<Tab>("overview");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [query, setQuery] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewResult, usersResult] = await Promise.all([adminApi<OverviewData>("/api/admin/overview"), adminApi<{ data: UserRow[] }>("/api/admin/users")]);
      setOverview(overviewResult); setUsers(usersResult.data); setNeedsLogin(false);
    } catch { setNeedsLogin(true); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function toggleUser(user: UserRow) {
    const status: UserStatus = user.status === "active" ? "suspended" : "active";
    try { await adminApi(`/api/admin/users/${user.id}`, { method: "PATCH", body: JSON.stringify({ status }) }); setUsers((rows) => rows.map((row) => row.id === user.id ? { ...row, status } : row)); toast.success(`${user.name ?? user.email} 已${status === "active" ? "恢复" : "暂停"}`); } catch { toast.error("用户状态更新失败"); }
  }
  async function changePlan(user: UserRow, plan: string) {
    try { await adminApi(`/api/admin/subscriptions/${user.id}`, { method: "PATCH", body: JSON.stringify({ plan, status: "active" }) }); setUsers((rows) => rows.map((row) => row.id === user.id ? { ...row, plan } : row)); toast.success("套餐与额度已同步"); } catch { toast.error("套餐更新失败"); }
  }
  async function toggleModel(model: ModelRow) {
    try { const result = await adminApi<{ data: ModelRow }>(`/api/admin/models/${model.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !model.enabled }) }); setOverview((value) => value ? { ...value, models: value.models.map((item) => item.id === model.id ? result.data : item) } : value); } catch { toast.error("模型状态更新失败"); }
  }
  function logout() { clearAdminSession(); setNeedsLogin(true); setOverview(null); }

  if (needsLogin) return <Login onSuccess={load} />;
  if (loading || !overview) return <main className="grid min-h-screen place-items-center bg-[#070a0e] text-sm text-white/35">正在连接控制平面…</main>;
  const filteredUsers = users.filter((user) => `${user.name ?? ""} ${user.email}`.toLowerCase().includes(query.toLowerCase()));
  const compact = (value: number) => new Intl.NumberFormat("zh-CN", { notation: "compact", maximumFractionDigits: 1 }).format(value);

  return <main className="min-h-screen"><aside className="fixed inset-y-0 left-0 hidden w-[240px] border-r border-white/[.06] bg-[#080c11] p-4 lg:block"><div className="flex items-center gap-3 px-2 py-2"><span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/[.08] text-emerald-300"><Orbit className="h-5 w-5" /></span><span><span className="block text-sm font-semibold tracking-[.13em]">北极光</span><span className="font-mono text-[8px] uppercase tracking-[.16em] text-white/30">Admin OS</span></span></div><nav className="mt-8 space-y-1">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition", tab === item.id ? "bg-white/[.07] text-white" : "text-white/38 hover:bg-white/[.035] hover:text-white/70")}><item.icon className={cn("h-4 w-4", tab === item.id && "text-emerald-300")} />{item.label}</button>)}</nav></aside><div className="lg:pl-[240px]"><header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[.06] bg-[#070a0e]/85 px-4 backdrop-blur-2xl sm:px-7"><div className="flex gap-1 lg:hidden">{tabs.map((item) => <Button key={item.id} aria-label={item.label} size="icon" variant={tab === item.id ? "outline" : "ghost"} onClick={() => setTab(item.id)}><item.icon className="h-4 w-4" /></Button>)}</div><span className="hidden text-xs text-white/35 lg:block">Platform administration</span><div className="flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full border border-emerald-300/10 bg-emerald-300/[.04] px-3 py-1.5 text-[10px] text-emerald-300 sm:flex"><ShieldCheck className="h-3.5 w-3.5" /> Secure admin session</span><Button aria-label="通知" size="icon" variant="ghost"><Bell className="h-4 w-4" /></Button><Button aria-label="退出" size="icon" variant="ghost" onClick={logout}><LogOut className="h-4 w-4" /></Button></div></header><div className="mx-auto max-w-[1500px] p-4 sm:p-7"><div className="mb-7"><p className="font-mono text-[10px] uppercase tracking-[.2em] text-emerald-300">Control plane / {tab}</p><h1 className="mt-2 text-3xl font-semibold capitalize tracking-[-.04em]">{tab}</h1></div>
  {tab === "overview" && <div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Active users" value={compact(overview.metrics.activeUsers)} icon={Users} /><Metric label="Requests / 24h" value={compact(overview.metrics.requests24h)} icon={Zap} /><Metric label="Success / 24h" value={`${overview.metrics.successRate24h.toFixed(2)}%`} icon={Activity} /><Metric label="Revenue this month" value={new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", maximumFractionDigits: 0 }).format(overview.metrics.revenueCentsMonth / 100)} icon={WalletCards} /></div><Card className="mt-3 p-6"><p className="text-sm text-white/70">System pulse</p><div className="mt-6 grid gap-3 sm:grid-cols-3">{[["Enabled models", overview.models.filter((model) => model.enabled).length], ["Active subscriptions", overview.metrics.activeSubscriptions], ["Average latency", `${overview.metrics.latencyMs24h}ms`]].map(([label, value]) => <div key={String(label)} className="rounded-xl border border-white/[.06] bg-black/15 p-4"><p className="text-[10px] text-white/25">{label}</p><p className="mt-2 font-mono text-lg">{value}</p></div>)}</div></Card></div>}
  {tab === "users" && <div><div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search users..." className="h-10 w-full rounded-xl border border-white/[.08] bg-white/[.025] pl-10 pr-4 text-sm outline-none focus:border-emerald-300/30" /></div><Card className="mt-4 overflow-hidden"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-xs"><thead className="text-[9px] uppercase tracking-[.14em] text-white/22"><tr>{["User", "Plan", "Quota", "Keys / Calls", "Role", "Status", "Action"].map((head) => <th key={head} className="px-5 py-4 font-medium">{head}</th>)}</tr></thead><tbody>{filteredUsers.map((user) => <tr key={user.id} className="border-t border-white/[.055] text-white/45"><td className="px-5 py-4"><p className="text-white/70">{user.name ?? "Unnamed"}</p><p className="mt-1 text-[10px] text-white/25">{user.email}</p></td><td className="px-5 py-4"><select aria-label={`调整 ${user.email} 套餐`} value={user.plan} onChange={(event) => changePlan(user, event.target.value)} className="rounded-lg border border-white/[.08] bg-[#0c1117] px-2 py-1 text-xs"><option value="free">Free</option><option value="pro">Pro</option><option value="enterprise">Enterprise</option></select></td><td className="px-5 py-4 font-mono text-[10px]">{compact(Number(user.monthlyTokenQuota))}</td><td className="px-5 py-4 font-mono text-[10px]">{user._count.apiKeys} / {compact(user._count.usageLogs)}</td><td className="px-5 py-4">{user.role}</td><td className="px-5 py-4"><StatusBadge status={user.status} /></td><td className="px-5 py-4"><Button size="sm" variant="outline" onClick={() => toggleUser(user)}>{user.status === "active" ? "Suspend" : "Restore"}</Button></td></tr>)}</tbody></table></div></Card></div>}
  {tab === "models" && <Card className="overflow-hidden"><div className="border-b border-white/[.06] p-5"><p className="text-sm text-white/70">Model routing matrix</p><p className="mt-1 text-[10px] text-white/25">开关会直接写入模型配置表。</p></div><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead className="text-[9px] uppercase tracking-[.14em] text-white/22"><tr>{["Model", "Provider", "Input / 1M", "Output / 1M", "Priority", "Enabled"].map((head) => <th key={head} className="px-5 py-4 font-medium">{head}</th>)}</tr></thead><tbody>{overview.models.map((model) => <tr key={model.id} className="border-t border-white/[.055] text-white/45"><td className="px-5 py-4 text-white/70">{model.slug}</td><td className="px-5 py-4">{model.provider}</td><td className="px-5 py-4 font-mono text-[10px]">${model.inputCostPerMToken}</td><td className="px-5 py-4 font-mono text-[10px]">${model.outputCostPerMToken}</td><td className="px-5 py-4">{model.priority}</td><td className="px-5 py-4"><button aria-label={`切换 ${model.slug}`} aria-pressed={model.enabled} onClick={() => toggleModel(model)} className={cn("relative h-5 w-9 rounded-full transition", model.enabled ? "bg-emerald-400" : "bg-white/10")}><span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white transition", model.enabled ? "left-[18px]" : "left-0.5")} /></button></td></tr>)}</tbody></table></div></Card>}
  {tab === "billing" && <div className="grid gap-3 xl:grid-cols-3"><Metric label="Revenue this month" value={new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", maximumFractionDigits: 0 }).format(overview.metrics.revenueCentsMonth / 100)} icon={WalletCards} /><Metric label="Active subscriptions" value={compact(overview.metrics.activeSubscriptions)} icon={CircleDollarSign} /><Metric label="Platform users" value={compact(overview.metrics.activeUsers)} icon={Users} /></div>}
  </div></div></main>;
}
