"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ApiError, apiRequest, setAccessToken, setDemoSession } from "@/lib/api-client";

const ease = [0.22, 1, 0.36, 1] as const;
const authBenefits = [
  { icon: ShieldCheck, title: "安全访问", copy: "密钥哈希存储" },
  { icon: KeyRound, title: "统一密钥", copy: "一个入口，多个模型" },
  { icon: CheckCircle2, title: "运行可观测", copy: "用量与成本清晰可见" },
];

type AuthResponse = {
  accessToken: string;
  verificationRequired?: boolean;
  emailSent?: boolean;
  devVerificationToken?: string;
};

const errorMessages: Record<string, string> = {
  INVALID_CREDENTIALS: "邮箱或密码不正确",
  EMAIL_ALREADY_EXISTS: "该邮箱已经注册",
  TOO_MANY_LOGIN_ATTEMPTS: "尝试次数过多，请稍后再试",
  ACCOUNT_TEMPORARILY_LOCKED: "账户已被临时锁定",
};

export function AuthScene({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const isLogin = mode === "login";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const data = new FormData(event.currentTarget);
    try {
      const result = await apiRequest<AuthResponse>(`/api/auth/${isLogin ? "login" : "register"}`, {
        method: "POST",
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          password: String(data.get("password") ?? ""),
          ...(!isLogin ? { name: String(data.get("name") ?? "") } : {}),
        }),
      });
      setAccessToken(result.accessToken);
      if (isLogin) {
        toast.success("欢迎回来，正在进入控制台");
        router.push("/dashboard");
      } else {
        const query = new URLSearchParams({ sent: result.emailSent ? "1" : "0" });
        if (result.devVerificationToken) query.set("token", result.devVerificationToken);
        router.push(`/verify-email?${query.toString()}`);
      }
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "REQUEST_FAILED";
      toast.error(errorMessages[code] ?? "暂时无法建立会话，请检查 API 服务是否已启动");
    } finally {
      setLoading(false);
    }
  }

  function enterDemo() {
    setDemoSession();
    toast.info("已进入只读游客体验，数据为演示内容");
    router.push("/dashboard");
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#070b0f] text-white">
      <div className="aurora pointer-events-none absolute -inset-[25%] opacity-75" />
      <div className="cinematic-grid pointer-events-none absolute inset-0 opacity-30" />
      <Link href="/" className="absolute left-5 top-5 z-20 inline-flex items-center gap-2 text-xs text-white/45 transition-colors hover:text-white sm:left-8 sm:top-8"><ArrowLeft className="h-4 w-4" /> 返回首页</Link>
      <div className="relative z-10 grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
        <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.1 }} className="relative hidden overflow-hidden border-r border-white/[.06] p-12 lg:flex lg:flex-col lg:justify-between">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl border border-emerald-300/20 bg-emerald-300/[.08]"><Image src="/assets/beijiguang-mark.svg" width={40} height={40} alt="北极光" priority /></span><span><span className="block text-base font-semibold tracking-[.12em]">北极光</span><span className="font-mono text-[9px] uppercase tracking-[.18em] text-white/35">AI Relay Platform</span></span></div>
          <div className="max-w-xl">
            <span className="font-mono text-[10px] uppercase tracking-[.22em] text-emerald-300">One gateway. Every model.</span>
            <h1 className="mt-6 text-balance text-6xl font-semibold leading-[1.02] tracking-[-.055em]">把复杂模型网络，变成一条清晰路径。</h1>
            <p className="mt-6 max-w-lg text-base leading-7 text-white/45">统一管理 API Keys、模型路由、调用成本与团队权限，让产品工程回到真正重要的地方。</p>
            <div className="mt-10 grid grid-cols-3 gap-3">{authBenefits.map(({ icon: ItemIcon, title, copy }) => <div key={title} className="rounded-2xl border border-white/[.07] bg-white/[.025] p-4"><ItemIcon className="h-4 w-4 text-emerald-300" /><p className="mt-5 text-xs text-white/75">{title}</p><p className="mt-1 text-[10px] text-white/30">{copy}</p></div>)}</div>
          </div>
          <p className="text-[10px] text-white/25">© 2026 北极光 AI Relay Platform</p>
        </motion.section>

        <section className="flex min-h-screen items-center justify-center px-5 py-20 sm:px-10">
          <motion.div initial={{ opacity: 0, y: 34, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: .9, delay: .12, ease }} className="w-full max-w-md">
            <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[.2em] text-emerald-300"><Sparkles className="h-3.5 w-3.5" /> {isLogin ? "Welcome back" : "Start building"}</span>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-.04em]">{isLogin ? "登录北极光控制台" : "创建你的工作空间"}</h2>
            <p className="mt-3 text-sm text-white/40">{isLogin ? "继续管理模型调用、成本与团队。" : "无需信用卡，几分钟内完成首次调用。"}</p>
            <Card className="mt-8 border-white/[.08] bg-white/[.025] p-6 shadow-none">
              <form onSubmit={submit} className="space-y-5">
                {!isLogin && <label className="block"><span className="mb-2 block text-xs text-white/55">名称</span><input name="name" required minLength={2} className="h-12 w-full rounded-xl border border-white/[.09] bg-black/20 px-4 text-sm outline-none transition focus:border-emerald-300/35 focus:ring-4 focus:ring-emerald-300/[.06]" placeholder="例如：Nova Studio" /></label>}
                <label className="block"><span className="mb-2 block text-xs text-white/55">邮箱</span><span className="relative block"><Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" /><input name="email" required type="email" autoComplete="email" className="h-12 w-full rounded-xl border border-white/[.09] bg-black/20 pl-11 pr-4 text-sm outline-none transition focus:border-emerald-300/35 focus:ring-4 focus:ring-emerald-300/[.06]" placeholder="name@company.com" /></span></label>
                <label className="block"><span className="mb-2 block text-xs text-white/55">密码</span><span className="relative block"><LockKeyhole className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" /><input name="password" required minLength={8} type={showPassword ? "text" : "password"} autoComplete={isLogin ? "current-password" : "new-password"} className="h-12 w-full rounded-xl border border-white/[.09] bg-black/20 pl-11 pr-12 text-sm outline-none transition focus:border-emerald-300/35 focus:ring-4 focus:ring-emerald-300/[.06]" placeholder="至少 8 位字符" /><button type="button" aria-label={showPassword ? "隐藏密码" : "显示密码"} onClick={() => setShowPassword((value) => !value)} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 transition hover:text-white">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span></label>
                {isLogin && <div className="flex justify-end text-[11px]"><button type="button" onClick={() => toast.info("密码重置邮件流程将在配置邮件域名后启用")} className="text-emerald-300/75 hover:text-emerald-300">忘记密码？</button></div>}
                <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading ? "正在建立安全会话…" : <>{isLogin ? "登录并进入" : "创建账户"}<ArrowRight className="ml-2 h-4 w-4" /></>}</Button>
              </form>
              <div className="my-6 flex items-center gap-3"><span className="h-px flex-1 bg-white/[.07]" /><span className="text-[10px] text-white/25">产品预览</span><span className="h-px flex-1 bg-white/[.07]" /></div>
              <Button type="button" variant="outline" className="w-full" onClick={enterDemo}>游客体验（演示数据）</Button>
            </Card>
            <p className="mt-6 text-center text-xs text-white/35">{isLogin ? "还没有账户？" : "已经拥有账户？"} <Link href={isLogin ? "/register" : "/login"} className="text-emerald-300/80 hover:text-emerald-300">{isLogin ? "免费注册" : "立即登录"}</Link></p>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
