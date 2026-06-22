"use client";

import { useEffect, useState } from "react";
import { Check, Copy, KeyRound, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ApiError, apiRequest, isDemoSession } from "@/lib/api-client";

type ApiKey = { id: string; name: string; prefix: string; lastFour: string; createdAt: string; lastUsedAt: string | null; rateLimitPerMinute: number };
const demoKeys: ApiKey[] = [{ id: "demo-production", name: "Production", prefix: "bjg_live_7Kx2", lastFour: "A91F", createdAt: "2026-05-18T00:00:00.000Z", lastUsedAt: "2026-06-21T08:00:00.000Z", rateLimitPerMinute: 120 }];

export function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const demo = typeof window !== "undefined" && isDemoSession();

  useEffect(() => {
    if (demo) { setKeys(demoKeys); setLoading(false); return; }
    apiRequest<{ data: ApiKey[] }>("/api/keys").then((result) => setKeys(result.data)).catch(() => toast.error("无法加载 API Keys，请重新登录")).finally(() => setLoading(false));
  }, [demo]);

  async function createKey() {
    if (demo) return toast.info("游客体验不会创建真实密钥");
    setCreating(true);
    try {
      const result = await apiRequest<{ id: string; name: string; apiKey: string }>("/api/keys", { method: "POST", body: JSON.stringify({ name: newName.trim() || "Untitled key", rateLimitPerMinute: 60, allowedIps: [] }) });
      setKeys((current) => [{ id: result.id, name: result.name, prefix: result.apiKey.slice(0, 13), lastFour: result.apiKey.slice(-4), createdAt: new Date().toISOString(), lastUsedAt: null, rateLimitPerMinute: 60 }, ...current]);
      setNewName(""); setShowCreate(false); setRevealedKey(result.apiKey);
    } catch (error) {
      toast.error(error instanceof ApiError && error.code === "EMAIL_VERIFICATION_REQUIRED" ? "请先完成邮箱验证" : "密钥创建失败");
    } finally { setCreating(false); }
  }

  async function removeKey(id: string) {
    if (demo) return toast.info("游客体验不会撤销真实密钥");
    try { await apiRequest(`/api/keys/${id}`, { method: "DELETE" }); setKeys((current) => current.filter((key) => key.id !== id)); toast.success("API Key 已撤销"); } catch { toast.error("撤销失败，请重试"); }
  }

  return <div>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="font-mono text-[10px] uppercase tracking-[.2em] text-emerald-300">Security / Credentials</p><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">API Keys</h1><p className="mt-2 text-sm text-white/35">创建、监控与撤销访问网关的密钥。</p></div><Button onClick={() => setShowCreate(true)}><Plus className="mr-2 h-4 w-4" /> 创建新密钥</Button></div>
    <Card className="mt-7 border-emerald-300/10 bg-emerald-300/[.035] p-4 shadow-none"><div className="flex gap-3"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /><div><p className="text-xs text-white/65">密钥只会完整展示一次</p><p className="mt-1 text-[11px] leading-5 text-white/30">平台仅保存不可逆 SHA-256 哈希。请将新密钥立即复制到安全的密钥管理服务。</p></div></div></Card>
    <Card className="mt-3 overflow-hidden border-white/[.07] bg-white/[.025] shadow-none"><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-xs"><thead className="text-[9px] uppercase tracking-[.14em] text-white/22"><tr>{["Name", "Key", "Created", "Last used", "RPM", ""].map((item) => <th key={item} className="px-5 py-4 font-medium">{item}</th>)}</tr></thead><tbody>{keys.map((key) => <tr key={key.id} className="border-t border-white/[.06] text-white/45"><td className="px-5 py-4"><span className="flex items-center gap-3 text-white/70"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white/[.05]"><KeyRound className="h-4 w-4 text-emerald-300" /></span>{key.name}</span></td><td className="px-5 py-4 font-mono text-[10px]">{key.prefix}••••{key.lastFour}</td><td className="px-5 py-4">{new Intl.DateTimeFormat("zh-CN").format(new Date(key.createdAt))}</td><td className="px-5 py-4">{key.lastUsedAt ? new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit" }).format(new Date(key.lastUsedAt)) : "Never"}</td><td className="px-5 py-4 font-mono text-[10px]">{key.rateLimitPerMinute}</td><td className="px-5 py-4 text-right"><Button aria-label={`撤销 ${key.name}`} variant="ghost" size="icon" onClick={() => removeKey(key.id)}><Trash2 className="h-3.5 w-3.5 text-rose-300" /></Button></td></tr>)}</tbody></table></div>{loading && <div className="py-16 text-center text-xs text-white/25">正在加载密钥…</div>}{!loading && keys.length === 0 && <div className="py-16 text-center"><KeyRound className="mx-auto h-8 w-8 text-white/18" /><p className="mt-4 text-sm text-white/45">还没有 API Key</p><p className="mt-1 text-xs text-white/25">创建一个密钥，开始第一次模型调用。</p></div>}</Card>

    <Dialog open={showCreate} onOpenChange={setShowCreate}><DialogContent><DialogTitle>创建 API Key</DialogTitle><DialogDescription className="mt-1">为不同环境使用独立密钥。</DialogDescription><label className="mt-6 block"><span className="mb-2 block text-xs text-white/50">密钥名称</span><input autoFocus value={newName} onChange={(event) => setNewName(event.target.value)} className="h-11 w-full rounded-xl border border-white/[.09] bg-black/20 px-4 text-sm outline-none focus:border-emerald-300/35" placeholder="例如：Production" /></label><div className="mt-6 flex justify-end gap-2"><Button variant="ghost" onClick={() => setShowCreate(false)}>取消</Button><Button disabled={creating} onClick={createKey}>{creating ? "正在创建…" : "创建密钥"}</Button></div></DialogContent></Dialog>
    <Dialog open={Boolean(revealedKey)} onOpenChange={(open) => { if (!open) setRevealedKey(null); }}><DialogContent className="max-w-lg border-emerald-300/20 bg-[#09120f] p-7"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-emerald-300/[.1] text-emerald-300"><Check className="h-5 w-5" /></span><DialogTitle className="mt-5 text-xl">密钥创建成功</DialogTitle><DialogDescription className="mt-2 text-sm">这是唯一一次完整展示，请立即复制保存。</DialogDescription>{revealedKey && <button onClick={() => { navigator.clipboard.writeText(revealedKey); toast.success("完整密钥已复制"); }} className="mt-6 flex w-full items-center justify-between rounded-xl border border-white/[.08] bg-black/25 px-4 py-4 text-left font-mono text-[11px] text-emerald-200"><span className="truncate">{revealedKey}</span><Copy className="ml-3 h-4 w-4 shrink-0" /></button>}<Button className="mt-6 w-full" onClick={() => setRevealedKey(null)}>我已安全保存</Button></DialogContent></Dialog>
  </div>;
}
