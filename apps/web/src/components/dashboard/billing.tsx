"use client";

import { useEffect, useState } from "react";
import { Check, Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiRequest, isDemoSession } from "@/lib/api-client";

type BillingData = {
  subscription: { plan: string; status: string; currentPeriodEnd?: string | null; cancelAtPeriodEnd: boolean };
  invoices: Array<{ id: string; stripeInvoiceId: string; amountPaid: number; currency: string; status: string; pdfUrl?: string | null; createdAt: string }>;
};

const demoBilling: BillingData = { subscription: { plan: "pro", status: "active", currentPeriodEnd: "2026-07-21T00:00:00.000Z", cancelAtPeriodEnd: false }, invoices: [{ id: "demo", stripeInvoiceId: "INV-DEMO-006", amountPaid: 19900, currency: "cny", status: "paid", createdAt: "2026-06-21T00:00:00.000Z" }] };

function navigateToStripe(rawUrl: string) {
  const url = new URL(rawUrl);
  if (url.protocol !== "https:" || !["checkout.stripe.com", "billing.stripe.com"].includes(url.hostname)) throw new Error("UNTRUSTED_BILLING_URL");
  window.location.assign(url.toString());
}

export function BillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const demo = typeof window !== "undefined" && isDemoSession();
  useEffect(() => { if (demo) setData(demoBilling); else apiRequest<BillingData>("/api/billing").then(setData).catch(() => toast.error("无法加载账单信息")); }, [demo]);

  async function openPortal() {
    if (demo) return toast.info("游客体验不会打开真实 Stripe 门户");
    try { const result = await apiRequest<{ url: string }>("/api/billing/portal", { method: "POST" }); navigateToStripe(result.url); } catch { toast.error("当前账户尚未建立 Stripe 客户记录"); }
  }

  async function upgrade() {
    if (demo) return toast.info("游客体验不会创建真实支付会话");
    const priceId = process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO;
    if (!priceId) return toast.error("尚未配置 Pro 套餐的 Stripe Price ID");
    try { const result = await apiRequest<{ url: string }>("/api/billing/checkout", { method: "POST", body: JSON.stringify({ priceId }) }); navigateToStripe(result.url); } catch { toast.error("无法创建支付会话"); }
  }

  if (!data) return <div className="h-[420px] animate-pulse rounded-2xl border border-white/[.06] bg-white/[.025]" />;
  const renewal = data.subscription.currentPeriodEnd ? new Intl.DateTimeFormat("zh-CN", { dateStyle: "long" }).format(new Date(data.subscription.currentPeriodEnd)) : "尚未设定";
  return <div><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-emerald-300">Workspace / Billing</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Billing & subscription</h1><p className="mt-2 text-sm text-white/35">管理套餐、支付方式与发票。</p></div><div className="mt-7 grid gap-3 xl:grid-cols-[1.4fr_1fr]"><Card className="relative overflow-hidden border-emerald-300/15 bg-emerald-300/[.045] p-6 shadow-none"><div className="absolute -right-20 -top-20 h-56 w-56 rounded-full bg-emerald-300/[.08] blur-3xl" /><div className="relative"><div className="flex items-start justify-between"><div><span className="rounded-full bg-emerald-300 px-2.5 py-1 text-[9px] font-medium uppercase text-emerald-950">{data.subscription.status}</span><h2 className="mt-5 text-2xl font-semibold capitalize">{data.subscription.plan}</h2><p className="mt-2 text-sm text-white/40">当前周期结束：{renewal}</p></div><p className="font-mono text-2xl">{data.subscription.plan === "pro" ? "¥199" : "¥0"}<span className="text-xs text-white/30"> / mo</span></p></div><div className="mt-8 grid gap-3 sm:grid-cols-2">{["统一模型网关", "安全 API Keys", "自动模型回退", "用量与成本追踪"].map((item) => <div key={item} className="flex items-center gap-2 text-xs text-white/55"><Check className="h-3.5 w-3.5 text-emerald-300" />{item}</div>)}</div><div className="mt-8 flex flex-wrap gap-2"><Button onClick={openPortal}>管理订阅 <ExternalLink className="ml-2 h-3.5 w-3.5" /></Button><Button variant="outline" onClick={upgrade}>升级 Pro</Button></div></div></Card><Card className="border-white/[.07] bg-white/[.025] p-6 shadow-none"><p className="text-sm text-white/70">Stripe Billing</p><p className="mt-2 text-xs leading-5 text-white/30">支付方式由 Stripe Customer Portal 安全托管。平台不保存卡号或 CVC。</p><Button variant="outline" className="mt-6 w-full" onClick={openPortal}>打开支付门户</Button></Card></div><Card className="mt-3 overflow-hidden border-white/[.07] bg-white/[.025] shadow-none"><div className="border-b border-white/[.06] px-5 py-4"><p className="text-sm text-white/70">Invoices</p></div>{data.invoices.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs"><thead className="text-[9px] uppercase tracking-[.14em] text-white/22"><tr>{["Invoice", "Date", "Amount", "Status", ""].map((head) => <th key={head} className="px-5 py-3 font-medium">{head}</th>)}</tr></thead><tbody>{data.invoices.map((invoice) => <tr key={invoice.id} className="border-t border-white/[.05] text-white/45"><td className="px-5 py-4 font-mono text-[10px] text-white/65">{invoice.stripeInvoiceId}</td><td className="px-5 py-4">{new Intl.DateTimeFormat("zh-CN").format(new Date(invoice.createdAt))}</td><td className="px-5 py-4 font-mono text-[10px]">{new Intl.NumberFormat("zh-CN", { style: "currency", currency: invoice.currency.toUpperCase() }).format(invoice.amountPaid / 100)}</td><td className="px-5 py-4"><span className="rounded-full bg-emerald-300/[.08] px-2 py-1 text-[9px] text-emerald-300">{invoice.status}</span></td><td className="px-5 py-4 text-right">{invoice.pdfUrl && <Button variant="ghost" size="icon" aria-label="下载发票" asChild><a href={invoice.pdfUrl} target="_blank" rel="noreferrer"><Download className="h-3.5 w-3.5" /></a></Button>}</td></tr>)}</tbody></table></div> : <div className="py-14 text-center text-xs text-white/25">暂无发票</div>}</Card></div>;
}
