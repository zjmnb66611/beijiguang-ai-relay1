"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, LoaderCircle, MailCheck, RefreshCw, XCircle } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type State = "waiting" | "verifying" | "verified" | "failed";

function VerifyEmailContent() {
  const params = useSearchParams();
  const token = params.get("token");
  const [state, setState] = useState<State>(token ? "verifying" : "waiting");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiRequest("/api/auth/verify-email/confirm", { method: "POST", body: JSON.stringify({ token }) })
      .then(() => setState("verified"))
      .catch(() => setState("failed"));
  }, [token]);

  async function resend() {
    setResending(true);
    try {
      const result = await apiRequest<{ devVerificationToken?: string }>("/api/auth/verify-email/resend", { method: "POST" });
      if (result.devVerificationToken) window.location.assign(`/verify-email?token=${encodeURIComponent(result.devVerificationToken)}`);
    } finally {
      setResending(false);
    }
  }

  const content = {
    waiting: { icon: MailCheck, title: "检查你的邮箱", copy: "我们已发送验证链接。验证完成后即可创建 API Key。", tone: "text-emerald-300" },
    verifying: { icon: LoaderCircle, title: "正在验证邮箱", copy: "请稍候，我们正在确认这条安全链接。", tone: "animate-spin text-emerald-300" },
    verified: { icon: CheckCircle2, title: "邮箱验证成功", copy: "账户已解锁，可以开始创建密钥和调用模型。", tone: "text-emerald-300" },
    failed: { icon: XCircle, title: "验证链接无效", copy: "链接可能已经过期或使用过，请重新发送一封验证邮件。", tone: "text-rose-300" },
  }[state];
  const Icon = content.icon;

  return <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#070b0f] px-5 text-white"><div className="aurora pointer-events-none absolute -inset-[25%] opacity-60" /><Card className="relative z-10 w-full max-w-md border-white/[.08] bg-[#0b1117]/90 p-8 text-center shadow-2xl"><Icon className={`mx-auto h-10 w-10 ${content.tone}`} /><h1 className="mt-6 text-2xl font-semibold tracking-[-.04em]">{content.title}</h1><p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-white/40">{content.copy}</p><div className="mt-8 space-y-3">{state === "verified" ? <Button className="w-full" asChild><Link href="/dashboard">进入控制台</Link></Button> : state !== "verifying" ? <Button className="w-full" variant="outline" disabled={resending} onClick={resend}><RefreshCw className={`mr-2 h-4 w-4 ${resending ? "animate-spin" : ""}`} />重新发送验证邮件</Button> : null}<Button className="w-full" variant="ghost" asChild><Link href="/login">返回登录</Link></Button></div></Card></main>;
}

export default function VerifyEmailPage() {
  return <Suspense fallback={<main className="grid min-h-screen place-items-center bg-[#070b0f] text-sm text-white/35">正在准备验证页面…</main>}><VerifyEmailContent /></Suspense>;
}
