"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Blocks,
  Braces,
  Check,
  ChevronRight,
  CircleGauge,
  CloudCog,
  Code2,
  Command,
  Fingerprint,
  Github,
  Globe2,
  KeyRound,
  Layers3,
  LockKeyhole,
  Menu,
  Moon,
  Route,
  ShieldCheck,
  Sparkles,
  Sun,
  TerminalSquare,
  TimerReset,
  X,
  Zap,
} from "lucide-react";
import { useTheme } from "next-themes";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const ease = [0.22, 1, 0.36, 1] as const;

const featureCards = [
  {
    title: "智能模型路由",
    copy: "在 OpenAI、Claude 与 Gemini 之间实时选择最优链路，失败时自动切换。",
    icon: Route,
    stat: "99.99%",
    label: "网关可用性",
    className: "md:col-span-2 md:row-span-2",
  },
  {
    title: "一次接入",
    copy: "兼容 OpenAI SDK，五分钟接入全部模型。",
    icon: Braces,
    stat: "18+",
    label: "模型供应商",
    className: "md:col-span-1",
  },
  {
    title: "可观测调用",
    copy: "逐请求查看 token、时延、错误与成本。",
    icon: Activity,
    stat: "42ms",
    label: "边缘鉴权",
    className: "md:col-span-1",
  },
  {
    title: "密钥安全",
    copy: "Key 仅展示一次，哈希存储并支持 IP 白名单。",
    icon: Fingerprint,
    stat: "AES-256",
    label: "静态加密",
    className: "md:col-span-1",
  },
  {
    title: "弹性限流",
    copy: "Redis 滑动窗口与套餐配额同时工作。",
    icon: TimerReset,
    stat: "1M+",
    label: "每分钟请求",
    className: "md:col-span-1",
  },
];

const requestData = [
  { time: "00", requests: 420, latency: 182 },
  { time: "04", requests: 620, latency: 164 },
  { time: "08", requests: 960, latency: 142 },
  { time: "12", requests: 1320, latency: 128 },
  { time: "16", requests: 1160, latency: 136 },
  { time: "20", requests: 1580, latency: 121 },
  { time: "24", requests: 1840, latency: 118 },
];

const modelData = [
  { name: "GPT-4.1", value: 42, color: "#45e9b4" },
  { name: "Claude", value: 31, color: "#7096ff" },
  { name: "Gemini", value: 19, color: "#b276ff" },
  { name: "Other", value: 8, color: "#394254" },
];

const plans = [
  {
    name: "Free",
    price: "¥0",
    desc: "适合个人实验与原型验证",
    features: ["每月 100K tokens", "3 个 API Keys", "基础调用分析", "社区支持"],
  },
  {
    name: "Pro",
    price: "¥199",
    desc: "为持续迭代的产品团队而生",
    features: ["每月 10M tokens", "无限 API Keys", "故障自动切换", "高级分析与告警", "优先支持"],
    featured: true,
  },
  {
    name: "Enterprise",
    price: "定制",
    desc: "合规、私有网络与专属容量",
    features: ["自定义额度与并发", "SSO / SAML", "专属模型与区域", "SLA 与技术支持"],
  },
];

const traceSteps = [
  { label: "输入鉴权", value: "8ms", icon: ShieldCheck },
  { label: "额度检查", value: "3ms", icon: CircleGauge },
  { label: "模型路由", value: "GPT-4.1", icon: Route },
  { label: "流式响应", value: "200 OK", icon: Zap },
];

const previewNavigation = [
  { label: "Overview", icon: Blocks },
  { label: "Usage", icon: BarChart3 },
  { label: "API Keys", icon: KeyRound },
  { label: "Billing", icon: CircleGauge },
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-3" aria-label="北极光首页">
      <span className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-xl border border-emerald-300/20 bg-emerald-300/[.08] shadow-[inset_0_1px_rgba(255,255,255,.12),0_0_30px_rgba(63,235,182,.12)] transition-transform duration-500 group-hover:-translate-y-0.5 group-hover:rotate-3">
        <Image src="/assets/beijiguang-mark.svg" width={36} height={36} alt="" priority />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block text-[15px] font-semibold tracking-[.16em]">北极光</span>
          <span className="mt-1 block font-mono text-[9px] uppercase tracking-[.18em] text-muted-foreground">AI Relay</span>
        </span>
      )}
    </Link>
  );
}

function Navbar() {
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { scrollY } = useScroll();
  const navOpacity = useTransform(scrollY, [0, 80], [0.45, 0.92]);
  const navBlur = useTransform(scrollY, [0, 80], [10, 22]);

  return (
    <motion.header
      style={{ backgroundColor: `hsl(var(--background) / ${navOpacity})`, backdropFilter: `blur(${navBlur}px)` }}
      className="fixed inset-x-0 top-0 z-50 border-b border-white/[.05]"
    >
      <div className="container flex h-16 items-center justify-between">
        <Brand />
        <nav className="hidden items-center gap-7 md:flex">
          {[
            ["能力", "#features"],
            ["控制台", "#console"],
            ["价格", "#pricing"],
            ["文档", "/docs"],
          ].map(([label, href]) => (
            <Link key={href} href={href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Button
            variant="ghost"
            size="icon"
            aria-label="切换主题"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Sun className="hidden h-4 w-4 dark:block" />
            <Moon className="h-4 w-4 dark:hidden" />
          </Button>
          <Button asChild variant="ghost" size="sm"><Link href="/login">登录</Link></Button>
          <Button asChild size="sm"><Link href="/register">免费开始 <ArrowRight className="ml-2 h-3.5 w-3.5" /></Link></Button>
        </div>
        <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setOpen((value) => !value)} aria-label="打开菜单">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>
      {open && (
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="border-t border-white/[.06] bg-background/95 px-5 py-5 backdrop-blur-2xl md:hidden">
          <div className="flex flex-col gap-1">
            {["能力", "控制台", "价格", "文档"].map((item) => <Button key={item} variant="ghost" className="justify-start">{item}</Button>)}
            <Button asChild className="mt-3"><Link href="/register">免费开始</Link></Button>
          </div>
        </motion.div>
      )}
    </motion.header>
  );
}

function AmbientScene() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div className="aurora absolute -inset-[20%]" />
      <div className="cinematic-grid absolute inset-0 opacity-60" />
      <div className="absolute left-1/2 top-[8%] h-[520px] w-[520px] -translate-x-1/2 rounded-full border border-white/[.05] shadow-[0_0_160px_rgba(49,234,181,.09),inset_0_0_120px_rgba(74,139,255,.05)]" />
      {Array.from({ length: 26 }).map((_, index) => (
        <motion.span
          key={index}
          className="absolute h-1 w-1 rounded-full bg-emerald-200/40"
          style={{ left: `${(index * 37) % 97}%`, top: `${12 + ((index * 53) % 78)}%` }}
          animate={{ y: [0, -14, 0], opacity: [.12, .65, .12] }}
          transition={{ duration: 4 + (index % 5), repeat: Infinity, delay: index * .16, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}

function HeroTerminal() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 54, rotateX: 8 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 1.2, delay: .45, ease }}
      className="relative mx-auto mt-16 max-w-5xl [perspective:1400px]"
    >
      <div className="absolute -inset-12 -z-10 rounded-[50%] bg-emerald-400/[.08] blur-3xl" />
      <Card className="noise relative overflow-hidden rounded-[26px] border-white/[.1] bg-[#080d12]/90 shadow-[0_45px_140px_rgba(0,0,0,.55),0_0_0_1px_rgba(255,255,255,.03)]">
        <div className="flex h-12 items-center justify-between border-b border-white/[.07] px-5">
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#ff6b6b]" /><span className="h-2.5 w-2.5 rounded-full bg-[#ffd166]" /><span className="h-2.5 w-2.5 rounded-full bg-[#44d7a8]" /></div>
          <span className="font-mono text-[10px] uppercase tracking-[.18em] text-white/35">gateway · live trace</span>
          <Command className="h-4 w-4 text-white/25" />
        </div>
        <div className="grid lg:grid-cols-[1.2fr_.8fr]">
          <div className="border-b border-white/[.07] p-6 text-left lg:border-b-0 lg:border-r">
            <div className="mb-5 flex items-center gap-2 font-mono text-[11px] text-emerald-300"><TerminalSquare className="h-4 w-4" /> POST /api/v1/chat</div>
            <pre className="overflow-x-auto font-mono text-[12px] leading-7 text-white/70"><code><span className="text-blue-300">const</span> response = <span className="text-blue-300">await</span> aurora.chat.create({"{"}{"\n"}  model: <span className="text-emerald-300">&quot;auto/best&quot;</span>,{"\n"}  messages: [{"{"} role: <span className="text-emerald-300">&quot;user&quot;</span>, content: prompt {"}"}],{"\n"}  fallback: <span className="text-violet-300">true</span>{"\n"}{"}"});</code></pre>
            <div className="mt-6 flex flex-wrap gap-2">
              {["auth 8ms", "route 14ms", "first token 118ms"].map((item) => <span key={item} className="rounded-full border border-white/[.07] bg-white/[.035] px-3 py-1.5 font-mono text-[10px] text-white/45">{item}</span>)}
            </div>
          </div>
          <div className="p-6">
            <div className="mb-5 flex items-center justify-between"><span className="text-xs text-white/45">实时链路</span><span className="flex items-center gap-2 text-[11px] text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> 健康</span></div>
            <div className="space-y-3">
              {traceSteps.map(({ label, value, icon: ItemIcon }, index) => <motion.div key={label} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: .8 + index * .12 }} className="flex items-center justify-between rounded-xl border border-white/[.06] bg-white/[.025] px-4 py-3"><span className="flex items-center gap-3 text-xs text-white/60"><ItemIcon className="h-4 w-4 text-emerald-300/80" />{label}</span><span className="font-mono text-[10px] text-white/40">{value}</span></motion.div>)}
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}

function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, 180]);
  const scale = useTransform(scrollYProgress, [0, .8], [1, .92]);
  const opacity = useTransform(scrollYProgress, [.55, 1], [1, 0]);

  return (
    <section ref={sectionRef} className="relative min-h-[1120px] overflow-hidden pb-40 pt-40 sm:pt-48">
      <AmbientScene />
      <motion.div style={{ y, scale, opacity }} className="container text-center">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, ease }} className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[.06] px-4 py-2 text-xs text-emerald-200/80 backdrop-blur-xl">
          <Sparkles className="h-3.5 w-3.5" /> 新一代多模型基础设施 <ChevronRight className="h-3.5 w-3.5" />
        </motion.div>
        <motion.h1 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, delay: .08, ease }} className="mx-auto max-w-5xl text-balance text-5xl font-semibold leading-[.98] tracking-[-.055em] sm:text-7xl lg:text-[96px]">
          让每一次模型调用
          <span className="mt-2 block bg-gradient-to-r from-emerald-200 via-white to-blue-300 bg-clip-text text-transparent">抵达最优答案</span>
        </motion.h1>
        <motion.p initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .9, delay: .2, ease }} className="mx-auto mt-7 max-w-2xl text-balance text-base leading-7 text-muted-foreground sm:text-lg">
          一个端点，连接全球领先模型。北极光为你的 AI 产品提供智能路由、统一计费、可观测性与企业级安全。
        </motion.p>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .8, delay: .32, ease }} className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg"><Link href="/register">免费接入 <ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/docs"><Code2 className="mr-2 h-4 w-4" /> 阅读文档</Link></Button>
        </motion.div>
        <HeroTerminal />
      </motion.div>
    </section>
  );
}

function SectionHeading({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .45 }} transition={{ duration: .85, ease }} className="mx-auto mb-14 max-w-3xl text-center">
      <span className="font-mono text-[11px] uppercase tracking-[.22em] text-emerald-400">{eyebrow}</span>
      <h2 className="mt-4 text-balance text-4xl font-semibold tracking-[-.045em] sm:text-6xl">{title}</h2>
      <p className="mx-auto mt-5 max-w-2xl text-balance leading-7 text-muted-foreground">{copy}</p>
    </motion.div>
  );
}

function Features() {
  return (
    <section id="features" className="relative py-28 sm:py-36">
      <div className="container">
        <SectionHeading eyebrow="Infrastructure, orchestrated" title="复杂留在底层，速度交给产品" copy="从密钥到模型、从请求到成本，每层基础设施都被设计成一个可观测、可扩展的整体。" />
        <div className="grid auto-rows-[260px] gap-4 md:grid-cols-3">
          {featureCards.map((feature, index) => (
            <motion.div key={feature.title} initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }} transition={{ duration: .7, delay: index * .08, ease }} whileHover={{ y: -8, rotateX: 2, rotateY: index % 2 ? -2 : 2 }} className={cn("group [perspective:1000px]", feature.className)}>
              <Card className="relative h-full overflow-hidden p-6 transition-[border-color,box-shadow,background-color] duration-500 group-hover:border-emerald-300/20 group-hover:bg-card/90 group-hover:shadow-[0_28px_100px_rgba(0,0,0,.4),0_0_60px_rgba(61,236,182,.08)]">
                <div className="absolute -right-16 -top-20 h-48 w-48 rounded-full bg-emerald-300/[.055] blur-3xl transition-transform duration-700 group-hover:translate-x-[-20px] group-hover:translate-y-[20px]" />
                <div className="relative flex h-full flex-col">
                  <feature.icon className="h-5 w-5 text-emerald-300" />
                  <div className="mt-auto">
                    <p className="font-mono text-3xl font-medium tracking-[-.04em] text-white/95">{feature.stat}</p>
                    <p className="mt-1 text-[11px] uppercase tracking-[.16em] text-muted-foreground">{feature.label}</p>
                    <h3 className="mt-5 text-lg font-medium">{feature.title}</h3>
                    <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{feature.copy}</p>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function DashboardPreview() {
  return (
    <section id="console" className="relative overflow-hidden py-28 sm:py-40">
      <div className="absolute inset-x-0 top-1/2 -z-10 h-[600px] -translate-y-1/2 bg-[radial-gradient(ellipse_at_center,rgba(46,232,176,.08),transparent_62%)]" />
      <div className="container">
        <SectionHeading eyebrow="Command center" title="每个请求，都有清晰的生命线" copy="不是装饰性的 mockup，而是一套围绕请求、时延、模型与成本建立的真实工作界面。" />
        <motion.div initial={{ opacity: 0, y: 70, rotateX: 8 }} whileInView={{ opacity: 1, y: 0, rotateX: 0 }} viewport={{ once: true, amount: .18 }} transition={{ duration: 1.1, ease }} className="[perspective:1600px]">
          <Card className="overflow-hidden rounded-[28px] border-white/[.1] bg-[#080c11]/95 shadow-[0_50px_160px_rgba(0,0,0,.58)]">
            <div className="grid min-h-[680px] lg:grid-cols-[220px_1fr]">
              <aside className="hidden border-r border-white/[.07] p-5 lg:block">
                <Brand />
                <div className="mt-10 space-y-1">
                  {previewNavigation.map(({ label, icon: NavIcon }, index) => <div key={label} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs", index === 0 ? "bg-white/[.07] text-white" : "text-white/38")}><NavIcon className="h-4 w-4" />{label}</div>)}
                </div>
                <div className="mt-10 rounded-2xl border border-emerald-300/10 bg-emerald-300/[.04] p-4"><p className="text-xs text-white/65">Pro plan</p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[.06]"><div className="h-full w-[68%] rounded-full bg-emerald-400" /></div><p className="mt-2 font-mono text-[9px] text-white/30">6.8M / 10M tokens</p></div>
              </aside>
              <div className="p-5 sm:p-7">
                <div className="mb-7 flex items-center justify-between"><div><p className="text-xl font-medium">Overview</p><p className="mt-1 text-xs text-white/35">Live system telemetry</p></div><span className="flex items-center gap-2 rounded-full border border-emerald-300/10 bg-emerald-300/[.05] px-3 py-1.5 text-[10px] text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> All systems normal</span></div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[["Requests", "184,203", "+12.8%"], ["Tokens", "24.8M", "+8.2%"], ["Success", "99.93%", "+0.4%"], ["P95 latency", "428ms", "-18.4%"]].map(([label, value, change]) => <div key={label} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4"><p className="text-[11px] text-white/35">{label}</p><p className="mt-3 font-mono text-xl text-white/90">{value}</p><p className="mt-2 text-[10px] text-emerald-300">{change}</p></div>)}
                </div>
                <div className="mt-3 grid gap-3 xl:grid-cols-[1.7fr_1fr]">
                  <div className="rounded-2xl border border-white/[.07] bg-white/[.02] p-5">
                    <div className="mb-5 flex items-center justify-between"><div><p className="text-xs text-white/65">Requests volume</p><p className="mt-1 text-[10px] text-white/28">Last 24 hours</p></div><Activity className="h-4 w-4 text-emerald-300" /></div>
                    <div className="h-64"><ResponsiveContainer width="100%" height="100%"><AreaChart data={requestData}><defs><linearGradient id="requestsGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#44e8b3" stopOpacity={.36} /><stop offset="100%" stopColor="#44e8b3" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="rgba(255,255,255,.045)" vertical={false} /><XAxis dataKey="time" tick={{ fill: "rgba(255,255,255,.25)", fontSize: 9 }} axisLine={false} tickLine={false} /><YAxis hide /><Tooltip contentStyle={{ background: "#10171d", border: "1px solid rgba(255,255,255,.08)", borderRadius: 12, fontSize: 11 }} /><Area type="monotone" dataKey="requests" stroke="#44e8b3" strokeWidth={2} fill="url(#requestsGradient)" /></AreaChart></ResponsiveContainer></div>
                  </div>
                  <div className="rounded-2xl border border-white/[.07] bg-white/[.02] p-5">
                    <p className="text-xs text-white/65">Model distribution</p><p className="mt-1 text-[10px] text-white/28">By requests</p>
                    <div className="h-44"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={modelData} innerRadius={48} outerRadius={68} paddingAngle={4} dataKey="value" stroke="none">{modelData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie></PieChart></ResponsiveContainer></div>
                    <div className="space-y-2">{modelData.slice(0, 3).map((item) => <div key={item.name} className="flex items-center justify-between text-[10px]"><span className="flex items-center gap-2 text-white/40"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: item.color }} />{item.name}</span><span className="font-mono text-white/60">{item.value}%</span></div>)}</div>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}

function Pricing() {
  return (
    <section id="pricing" className="py-28 sm:py-40">
      <div className="container">
        <SectionHeading eyebrow="Simple, transparent" title="从第一行代码，到规模化增长" copy="按团队阶段选择套餐。模型用量透明计费，没有隐藏平台费。" />
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan, index) => (
            <motion.div key={plan.name} initial={{ opacity: 0, y: 42 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: .7, delay: index * .1, ease }} whileHover={{ y: -10, rotateX: 1.5 }} className="[perspective:1000px]">
              <Card className={cn("relative h-full overflow-hidden p-7 transition-all duration-500", plan.featured && "border-emerald-300/30 bg-emerald-300/[.045] shadow-[0_0_100px_rgba(54,231,174,.1)]")}>
                {plan.featured && <span className="absolute right-5 top-5 rounded-full bg-emerald-300 px-3 py-1 text-[10px] font-medium text-emerald-950">最受欢迎</span>}
                <p className="text-lg font-medium">{plan.name}</p><p className="mt-2 min-h-10 text-sm leading-5 text-muted-foreground">{plan.desc}</p>
                <div className="mt-8 flex items-end gap-2"><span className="text-4xl font-semibold tracking-[-.05em]">{plan.price}</span>{plan.price.startsWith("¥") && <span className="pb-1 text-xs text-muted-foreground">/ 月</span>}</div>
                <Button variant={plan.featured ? "default" : "outline"} className="mt-7 w-full">{plan.name === "Enterprise" ? "联系销售" : "开始使用"}</Button>
                <div className="mt-8 space-y-3">{plan.features.map((feature) => <div key={feature} className="flex items-center gap-3 text-sm text-muted-foreground"><span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-300/[.08] text-emerald-300"><Check className="h-3 w-3" /></span>{feature}</div>)}</div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CallToAction() {
  return (
    <section className="py-24">
      <div className="container">
        <motion.div initial={{ opacity: 0, scale: .96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ duration: .9, ease }} className="noise relative overflow-hidden rounded-[32px] border border-emerald-300/15 bg-[#0a1515] px-6 py-20 text-center shadow-[0_40px_140px_rgba(0,0,0,.4)] sm:px-16">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_110%,rgba(56,235,177,.24),transparent_48%)]" />
          <div className="relative"><span className="font-mono text-[10px] uppercase tracking-[.24em] text-emerald-300">Ready when you are</span><h2 className="mx-auto mt-5 max-w-3xl text-balance text-4xl font-semibold tracking-[-.05em] sm:text-6xl">把模型接入，变成增长加速器</h2><p className="mx-auto mt-5 max-w-xl text-balance leading-7 text-white/50">免费创建账户，五分钟内获得第一个生产级 API Key。</p><div className="mt-9 flex justify-center"><Button asChild size="lg"><Link href="/register">启动你的网关 <ArrowRight className="ml-2 h-4 w-4" /></Link></Button></div></div>
        </motion.div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/[.06] py-12">
      <div className="container flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between"><div><Brand /><p className="mt-4 max-w-sm text-xs leading-5 text-muted-foreground">为 AI 产品提供稳定、透明、可扩展的模型基础设施。</p></div><div className="flex flex-wrap items-center gap-5 text-xs text-muted-foreground">{["Docs", "API", "Status", "Legal"].map((item) => <Link key={item} href="#" className="hover:text-foreground">{item}</Link>)}<Link href="#" aria-label="GitHub"><Github className="h-4 w-4" /></Link></div></div>
    </footer>
  );
}

export function CinematicLanding() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 90, damping: 24, mass: .35 });

  return (
    <main className="relative min-h-screen bg-background">
      <motion.div style={{ scaleX: smoothProgress }} className="fixed inset-x-0 top-0 z-[70] h-px origin-left bg-gradient-to-r from-emerald-300 via-cyan-300 to-violet-400" />
      <Navbar />
      <Hero />
      <Features />
      <DashboardPreview />
      <Pricing />
      <CallToAction />
      <Footer />
    </main>
  );
}
