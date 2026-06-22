"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, Bell, CircleDollarSign, Command, KeyRound, LayoutDashboard, LogOut, Menu, Orbit, Search, TerminalSquare, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { apiRequest, clearSession, isDemoSession } from "@/lib/api-client";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Usage", href: "/dashboard/usage", icon: BarChart3 },
  { label: "API Keys", href: "/dashboard/keys", icon: KeyRound },
  { label: "Billing", href: "/dashboard/billing", icon: CircleDollarSign },
];

type Viewer = { name: string | null; email: string; emailVerifiedAt: string | null };

function Sidebar({ onNavigate, viewer, demo }: { onNavigate?: () => void; viewer: Viewer | null; demo: boolean }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col bg-[#080c11] p-4 text-white">
      <Link href="/" className="flex items-center gap-3 px-2 py-2"><span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/[.08] text-emerald-300"><Orbit className="h-5 w-5" /></span><span><span className="block text-sm font-semibold tracking-[.13em]">北极光</span><span className="font-mono text-[8px] uppercase tracking-[.16em] text-white/30">Console</span></span></Link>
      <nav className="mt-8 space-y-1">
        {navigation.map((item) => {
          const active = pathname === item.href;
          return <Link onClick={onNavigate} key={item.href} href={item.href} className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors", active ? "bg-white/[.07] text-white" : "text-white/38 hover:bg-white/[.035] hover:text-white/75")}>
            {active && <motion.span layoutId="active-nav" className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-emerald-300" />}
            <item.icon className={cn("h-4 w-4", active && "text-emerald-300")} />{item.label}
          </Link>;
        })}
      </nav>
      <div className="mt-8 px-3 text-[9px] font-medium uppercase tracking-[.16em] text-white/20">Developer</div>
      <Link href="/docs" className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-white/38 transition hover:bg-white/[.035] hover:text-white/75"><TerminalSquare className="h-4 w-4" /> API Docs</Link>
      <div className="mt-auto rounded-2xl border border-emerald-300/10 bg-emerald-300/[.04] p-4">
        <div className="flex items-center justify-between"><span className="text-xs text-white/70">{demo ? "Demo mode" : "Live workspace"}</span><span className="font-mono text-[9px] text-emerald-300">{demo ? "SAMPLE" : "LIVE"}</span></div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full w-[68%] rounded-full bg-gradient-to-r from-emerald-400 to-cyan-300" /></div>
        <p className="mt-2 font-mono text-[9px] text-white/25">{demo ? "演示数据不会产生费用" : viewer?.emailVerifiedAt ? "邮箱已验证" : "请完成邮箱验证"}</p>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-xl px-2 py-2"><span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-emerald-300 to-blue-400 text-xs font-semibold text-emerald-950">{(viewer?.name ?? "D").slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1"><span className="block truncate text-xs text-white/70">{viewer?.name ?? (demo ? "游客体验" : "Workspace")}</span><span className="block truncate text-[9px] text-white/25">{viewer?.email ?? (demo ? "demo@beijiguang.cn" : "loading...")}</span></span></div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const [demo, setDemo] = useState(false);
  useEffect(() => {
    const demoSession = isDemoSession();
    setDemo(demoSession);
    if (!demoSession) apiRequest<{ user: Viewer }>("/api/me").then((result) => setViewer(result.user)).catch(() => undefined);
  }, []);
  async function logout() {
    if (!demo) await apiRequest("/api/auth/logout", { method: "POST" }).catch(() => undefined);
    clearSession();
    router.push("/login");
  }
  return (
    <main className="min-h-screen bg-[#070a0e] text-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[240px] border-r border-white/[.06] lg:block"><Sidebar viewer={viewer} demo={demo} /></aside>
      {mobileOpen && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="关闭菜单" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} /><motion.aside initial={{ x: -280 }} animate={{ x: 0 }} className="absolute inset-y-0 left-0 w-[260px] border-r border-white/[.07]"><Sidebar viewer={viewer} demo={demo} onNavigate={() => setMobileOpen(false)} /><Button aria-label="关闭菜单" variant="ghost" size="icon" className="absolute right-3 top-3" onClick={() => setMobileOpen(false)}><X className="h-4 w-4" /></Button></motion.aside></div>}
      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[.06] bg-[#070a0e]/80 px-4 backdrop-blur-2xl sm:px-7">
          <div className="flex items-center gap-3"><Button aria-label="打开菜单" variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)}><Menu className="h-5 w-5" /></Button><div className="hidden h-9 w-[280px] items-center gap-2 rounded-xl border border-white/[.07] bg-white/[.025] px-3 text-xs text-white/25 sm:flex"><Search className="h-4 w-4" /> Search anything...<span className="ml-auto flex items-center gap-1 rounded-md border border-white/[.07] px-1.5 py-1 font-mono text-[9px]"><Command className="h-3 w-3" /> K</span></div></div>
          <div className="flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full border border-emerald-300/10 bg-emerald-300/[.04] px-3 py-1.5 text-[10px] text-emerald-300 sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> {demo ? "Demo data" : "Live API"}</span><Button aria-label="通知" variant="ghost" size="icon"><Bell className="h-4 w-4" /></Button><Button aria-label="退出登录" title="退出登录" variant="ghost" size="icon" onClick={logout}><LogOut className="h-4 w-4" /></Button></div>
        </header>
        <div className="mx-auto max-w-[1500px] p-4 sm:p-7">{children}</div>
      </div>
    </main>
  );
}
