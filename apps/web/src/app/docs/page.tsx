"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Braces, KeyRound, Orbit, Route, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const code = `const response = await fetch("https://api.beijiguang.cn/api/v1/chat", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": process.env.BEIJIGUANG_API_KEY
  },
  body: JSON.stringify({
    model: "auto/best",
    stream: true,
    messages: [{ role: "user", content: "Hello" }]
  })
});

for await (const chunk of response.body) {
  process.stdout.write(new TextDecoder().decode(chunk));
}`;

const steps = [
  { icon: KeyRound, title: "创建密钥", copy: "Key 仅展示一次" },
  { icon: Route, title: "选择模型", copy: "使用 auto/best 自动路由" },
  { icon: ShieldCheck, title: "上线调用", copy: "内置限流与故障转移" },
];

export default function DocsPage() {
  const [copied, setCopied] = useState(false);
  async function copyCode() { await navigator.clipboard.writeText(code); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }
  return <main className="min-h-screen bg-[#070a0e] text-white"><header className="border-b border-white/[.06]"><div className="container flex h-16 items-center justify-between"><Link href="/" className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-300/20 bg-emerald-300/[.08] text-emerald-300"><Orbit className="h-5 w-5" /></span><span className="text-sm font-semibold tracking-[.12em]">北极光 Docs</span></Link><Button asChild size="sm"><Link href="/dashboard/keys">创建 API Key <ArrowRight className="ml-2 h-3.5 w-3.5" /></Link></Button></div></header><div className="container grid gap-12 py-16 lg:grid-cols-[280px_1fr]"><aside className="hidden lg:block"><p className="font-mono text-[9px] uppercase tracking-[.2em] text-white/25">Getting started</p><nav className="mt-4 space-y-1">{[["快速开始", "#quickstart"], ["鉴权", "#authentication"], ["流式响应", "#streaming"], ["错误码", "#errors"]].map(([item, href], index) => <a key={item} href={href} className={`block rounded-xl px-3 py-2 text-sm ${index === 0 ? "bg-white/[.06] text-white" : "text-white/35 hover:text-white"}`}>{item}</a>)}</nav></aside><article id="quickstart" className="max-w-3xl scroll-mt-8"><Link href="/" className="mb-8 inline-flex items-center gap-2 text-xs text-white/35 hover:text-white"><ArrowLeft className="h-4 w-4" /> 返回首页</Link><p className="font-mono text-[10px] uppercase tracking-[.22em] text-emerald-300">Quickstart</p><h1 className="mt-4 text-5xl font-semibold tracking-[-.05em]">五分钟完成第一次调用</h1><p className="mt-5 text-base leading-7 text-white/42">通过统一 REST 网关调用多个模型供应商；使用 <code className="text-emerald-300">auto/best</code> 自动选择已启用的优先路由。</p><div className="mt-10 grid gap-3 sm:grid-cols-3">{steps.map(({ icon: StepIcon, title, copy }) => <Card key={title} className="p-4 shadow-none"><StepIcon className="h-4 w-4 text-emerald-300" /><p className="mt-4 text-sm text-white/70">{title}</p><p className="mt-2 text-xs leading-5 text-white/30">{copy}</p></Card>)}</div><Card className="mt-8 overflow-hidden border-white/[.08] bg-[#0b1117] shadow-none"><div className="flex h-11 items-center justify-between border-b border-white/[.06] px-4"><span className="flex items-center gap-2 text-[10px] text-white/35"><Braces className="h-3.5 w-3.5" /> Node.js</span><button onClick={copyCode} className="text-[10px] text-emerald-300">{copied ? "Copied" : "Copy"}</button></div><pre className="overflow-x-auto p-5 font-mono text-[12px] leading-7 text-white/65"><code>{code}</code></pre></Card><section id="authentication" className="scroll-mt-8 pt-16"><h2 className="text-2xl font-semibold">鉴权</h2><p className="mt-3 text-sm leading-6 text-white/40">推荐使用 <code className="text-white/65">x-api-key</code> 请求头。密钥只在创建时完整显示，服务端仅保存不可逆哈希。</p></section><section id="streaming" className="scroll-mt-8 pt-12"><h2 className="text-2xl font-semibold">流式响应</h2><p className="mt-3 text-sm leading-6 text-white/40">设置 <code className="text-white/65">stream: true</code> 后返回 <code className="text-white/65">text/event-stream</code>，以 <code className="text-white/65">data: [DONE]</code> 结束。</p></section><section id="errors" className="scroll-mt-8 pt-12"><h2 className="text-2xl font-semibold">常见错误</h2><p className="mt-3 text-sm leading-6 text-white/40">401 密钥无效；402 月度额度用尽；404 模型未启用；429 触发密钥级限流；502 上游供应商不可用。</p></section></article></div></main>;
}
